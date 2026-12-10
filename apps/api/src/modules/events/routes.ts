import { Router } from "express";
import { Prisma } from "@prisma/client";
import { prisma } from "../../db.js";
import { badRequest, notFound } from "../../lib/errors.js";
import { eventIdParam, getOwnedEvent, param } from "../../lib/event-access.js";
import { slugify } from "../../lib/slug.js";
import { requireOrg, validate } from "../../middleware/require-auth.js";
import {
  EVENT_STATUSES,
  defaultSections,
  parseSectionContent,
  sectionHasContent,
  sectionsPayloadSchema,
  themeSchema,
  eventCreateSchema,
  eventLimitsSchema,
  eventUpdateSchema,
  type EventCreateInput,
  type EventStatus,
  type SectionType,
} from "@mela/shared";
import { getRegistrationCounts, withSeats } from "./service.js";
import { escapeLike } from "../../lib/search.js";
import { deleteImage } from "../../lib/storage.js";
import { sectionsRouter } from "../sections/routes.js";
import { formFieldsRouter } from "../form-fields/routes.js";
import { ticketsRouter } from "../tickets/routes.js";
import { participantsRouter } from "../participants/routes.js";

export const eventsRouter = Router();

async function uniqueSlug(name: string) {
  const base = slugify(name);
  let slug = base;
  let suffix = 2;

  while (await prisma.event.findUnique({ where: { slug }, select: { id: true } })) {
    slug = `${base}-${suffix++}`;
  }
  return slug;
}

const emptyToNull = (value: string | undefined | null) => (value ? value : null);

eventsRouter.get("/", async (req, res) => {
  const orgId = requireOrg(req).id;
  const rawStatus = typeof req.query.status === "string" ? req.query.status : undefined;
  const status = EVENT_STATUSES.includes(rawStatus as EventStatus)
    ? (rawStatus as EventStatus)
    : undefined;
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const page = Math.max(1, Number(req.query.page) || 1);
  const pageSize = 12;

  const where: Prisma.EventWhereInput = {
    organizationId: orgId,
    ...(status ? { status } : {}),
    ...(q ? { name: { contains: escapeLike(q), mode: "insensitive" } } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.event.findMany({
      where,
      orderBy: { startsAt: "asc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        _count: { select: { registrations: { where: { status: "CONFIRMED" } } } },
        ticketCategories: { orderBy: { position: "asc" } },
      },
    }),
    prisma.event.count({ where }),
  ]);

  res.json({
    events: items.map((event) => ({
      id: event.id,
      name: event.name,
      slug: event.slug,
      status: event.status,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      mode: event.mode,
      venue: event.venue,
      bannerUrl: event.bannerUrl,
      category: event.category,
      registrationClosed: event.registrationClosed,
      registrations: event._count.registrations,
      capacity: event.maxRegistrations,
      seats: event.ticketCategories.reduce((sum, category) => sum + category.capacity, 0),
    })),
    total,
    page,
    pageSize,
  });
});

eventsRouter.post("/", validate({ body: eventCreateSchema }), async (req, res) => {
  const org = requireOrg(req);
  const input = req.body as EventCreateInput;

  const event = await prisma.event.create({
    data: {
      organizationId: org.id,
      name: input.name,
      slug: await uniqueSlug(input.name),
      description: input.description,
      category: input.category,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      mode: input.mode,
      venue: emptyToNull(input.venue),
      onlineUrl: emptyToNull(input.onlineUrl),
      organizerName: input.organizerName,
      contactEmail: input.contactEmail,
      contactPhone: input.contactPhone,
      bannerUrl: emptyToNull(input.bannerUrl),
      logoUrl: emptyToNull(input.logoUrl),
      sections: {
        create: defaultSections(),
      },
      ticketCategories: {
        create: {
          name: "General",
          description: "Standard entry pass.",
          capacity: 100,
          position: 0,
        },
      },
    },
  });

  res.status(201).json({ event });
});

eventsRouter.get("/:id", async (req, res) => {
  const orgId = requireOrg(req).id;
  const event = await getOwnedEvent(orgId, param(req, "id"));

  const [sections, formFields, ticketCategories, counts] = await Promise.all([
    prisma.eventSection.findMany({
      where: { eventId: event.id },
      orderBy: { position: "asc" },
    }),
    prisma.formField.findMany({
      where: { eventId: event.id },
      orderBy: { position: "asc" },
    }),
    prisma.ticketCategory.findMany({
      where: { eventId: event.id },
      orderBy: { position: "asc" },
    }),
    getRegistrationCounts(event.id),
  ]);

  res.json({
    event,
    sections,
    formFields,
    ticketCategories: withSeats(ticketCategories, counts),
    counts: { registrations: counts.total },
  });
});

eventsRouter.patch("/:id", validate({ body: eventUpdateSchema }), async (req, res) => {
  const orgId = requireOrg(req).id;
  const event = await getOwnedEvent(orgId, param(req, "id"));
  const input = req.body as Partial<EventCreateInput>;

  if (event.status === "CANCELLED") {
    throw badRequest("This event was cancelled and can no longer be edited");
  }

  // The payload may only contain one of the two dates, so compare the dates the
  // event will actually have rather than the ones in the request.
  const startsAt = input.startsAt ?? event.startsAt;
  const endsAt = input.endsAt ?? event.endsAt;
  if (endsAt <= startsAt) throw badRequest("End time must be after start time");

  let slug = event.slug;
  if (input.name && input.name !== event.name && event.status !== "PUBLISHED") {
    slug = await uniqueSlug(input.name);
  }

  const previousBanner = event.bannerUrl;
  const previousLogo = event.logoUrl;

  const updated = await prisma.event.update({
    where: { id: event.id },
    data: {
      ...input,
      slug,
      venue: input.venue === undefined ? undefined : emptyToNull(input.venue),
      onlineUrl: input.onlineUrl === undefined ? undefined : emptyToNull(input.onlineUrl),
      bannerUrl: input.bannerUrl === undefined ? undefined : emptyToNull(input.bannerUrl),
      logoUrl: input.logoUrl === undefined ? undefined : emptyToNull(input.logoUrl),
    },
  });

  // Replacements and removals should not leave the old files behind on
  // Cloudinary. Failed cleanups are logged, never surfaced to the user.
  if (input.bannerUrl !== undefined && previousBanner !== updated.bannerUrl) {
    void deleteImage(previousBanner, orgId).catch(() => undefined);
  }
  if (input.logoUrl !== undefined && previousLogo !== updated.logoUrl) {
    void deleteImage(previousLogo, orgId).catch(() => undefined);
  }

  res.json({ event: updated });
});

eventsRouter.delete("/:id", async (req, res) => {
  const orgId = requireOrg(req).id;
  const event = await getOwnedEvent(orgId, param(req, "id"));

  if (event.status === "PUBLISHED") {
    throw badRequest("Unpublish the event before deleting it");
  }

  const { bannerUrl, logoUrl } = event;
  await prisma.event.delete({ where: { id: event.id } });

  void deleteImage(bannerUrl, orgId).catch(() => undefined);
  void deleteImage(logoUrl, orgId).catch(() => undefined);

  res.json({ ok: true });
});

eventsRouter.post("/:id/publish", async (req, res) => {
  const orgId = requireOrg(req).id;
  const event = await getOwnedEvent(orgId, param(req, "id"));

  if (event.status === "CANCELLED") throw badRequest("A cancelled event cannot be published");
  if (event.endsAt < new Date()) throw badRequest("This event has already ended");

  const categories = await prisma.ticketCategory.count({ where: { eventId: event.id } });
  if (categories === 0) throw badRequest("Add at least one ticket category before publishing");
  if (!event.description || event.description.length < 20) {
    throw badRequest("Add a description of at least 20 characters before publishing");
  }

  const sections = await prisma.eventSection.findMany({
    where: { eventId: event.id, isVisible: true },
  });
  if (!sections.some((section) => sectionHasContent(section.type, section.content))) {
    throw badRequest("Add some content to the landing page before publishing");
  }

  const updated = await prisma.event.update({
    where: { id: event.id },
    data: { status: "PUBLISHED", publishedAt: event.publishedAt ?? new Date() },
  });

  res.json({ event: updated });
});

eventsRouter.post("/:id/cancel", async (req, res) => {
  const event = await getOwnedEvent(requireOrg(req).id, param(req, "id"));

  if (event.status === "CANCELLED") {
    res.json({ event });
    return;
  }

  const updated = await prisma.event.update({
    where: { id: event.id },
    data: { status: "CANCELLED", registrationClosed: true },
  });

  res.json({ event: updated });
});

eventsRouter.post("/:id/unpublish", async (req, res) => {
  const event = await getOwnedEvent(requireOrg(req).id, param(req, "id"));
  if (event.status === "CANCELLED") throw badRequest("A cancelled event cannot be republished");

  const updated = await prisma.event.update({
    where: { id: event.id },
    data: { status: "UNPUBLISHED" },
  });
  res.json({ event: updated });
});

eventsRouter.post("/:id/close-registration", async (req, res) => {
  const event = await getOwnedEvent(requireOrg(req).id, param(req, "id"));
  const updated = await prisma.event.update({
    where: { id: event.id },
    data: { registrationClosed: true },
  });
  res.json({ event: updated });
});

eventsRouter.post("/:id/reopen-registration", async (req, res) => {
  const event = await getOwnedEvent(requireOrg(req).id, param(req, "id"));
  const updated = await prisma.event.update({
    where: { id: event.id },
    data: { registrationClosed: false },
  });
  res.json({ event: updated });
});

eventsRouter.put("/:id/sections", validate({ body: sectionsPayloadSchema }), async (req, res) => {
  const event = await getOwnedEvent(requireOrg(req).id, param(req, "id"));
  const { sections } = req.body as {
    sections: { type: SectionType; isVisible: boolean; content: unknown }[];
  };

  const types = new Set(sections.map((section) => section.type));
  if (types.size !== sections.length) throw badRequest("Duplicate section types are not allowed");

  const parsed = sections.map((section, position) => ({
    eventId: event.id,
    type: section.type,
    position,
    isVisible: section.isVisible,
    content: parseSectionContent(section.type, section.content) as Prisma.InputJsonValue,
  }));

  await prisma.$transaction([
    prisma.eventSection.deleteMany({ where: { eventId: event.id } }),
    prisma.eventSection.createMany({ data: parsed }),
  ]);

  const updated = await prisma.eventSection.findMany({
    where: { eventId: event.id },
    orderBy: { position: "asc" },
  });

  res.json({ sections: updated });
});

eventsRouter.put("/:id/theme", validate({ body: themeSchema }), async (req, res) => {
  const event = await getOwnedEvent(requireOrg(req).id, param(req, "id"));
  const theme = req.body as { template: "EDITORIAL" | "POSTER"; accentColor: string; fontFamily: "serif" | "sans" };

  const updated = await prisma.event.update({
    where: { id: event.id },
    data: theme,
  });

  res.json({ event: updated });
});

eventsRouter.patch("/:id/limits", validate({ body: eventLimitsSchema }), async (req, res) => {
  const event = await getOwnedEvent(requireOrg(req).id, param(req, "id"));
  const input = req.body as {
    maxRegistrations?: number | null;
    regOpensAt?: Date | null;
    regClosesAt?: Date | null;
  };

  if (input.regOpensAt && input.regClosesAt && input.regClosesAt <= input.regOpensAt) {
    throw badRequest("Registration close date must be after the open date");
  }

  const regOpensAt = input.regOpensAt === undefined ? event.regOpensAt : input.regOpensAt;
  const regClosesAt = input.regClosesAt === undefined ? event.regClosesAt : input.regClosesAt;
  if (regOpensAt && regClosesAt && regClosesAt <= regOpensAt) {
    throw badRequest("Registration close date must be after the open date");
  }

  const updated = await prisma.$transaction(async (tx) => {
    // The registration flow locks this row before counting seats. Taking the
    // same lock here keeps a limit change from racing a last-seat registration.
    await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${event.id} FOR UPDATE`;

    if (input.maxRegistrations !== undefined && input.maxRegistrations !== null) {
      const confirmed = await tx.registration.count({
        where: { eventId: event.id, status: "CONFIRMED" },
      });
      if (confirmed > input.maxRegistrations) {
        throw badRequest(
          `${confirmed} people are already registered, so the limit cannot be lower than that`,
        );
      }
    }

    return tx.event.update({
      where: { id: event.id },
      data: {
        maxRegistrations: input.maxRegistrations === undefined ? undefined : input.maxRegistrations,
        regOpensAt: input.regOpensAt === undefined ? undefined : input.regOpensAt,
        regClosesAt: input.regClosesAt === undefined ? undefined : input.regClosesAt,
      },
    });
  });

  res.json({ event: updated });
});

eventsRouter.get("/:id/stats", async (req, res) => {
  const event = await getOwnedEvent(requireOrg(req).id, param(req, "id"));
  const [counts, categories] = await Promise.all([
    getRegistrationCounts(event.id),
    prisma.ticketCategory.findMany({
      where: { eventId: event.id },
      orderBy: { position: "asc" },
    }),
  ]);

  const ticketCategories = withSeats(categories, counts);
  const seats = categories.reduce((sum, category) => sum + category.capacity, 0);

  res.json({
    totalRegistrations: counts.total,
    ticketCategories,
    seats,
    remaining: Math.max(0, seats - counts.total),
    maxRemaining:
      event.maxRegistrations === null ? null : Math.max(0, event.maxRegistrations - counts.total),
  });
});

eventsRouter.use("/:eventId/sections", sectionsRouter);
eventsRouter.use("/:eventId/form-fields", formFieldsRouter);
eventsRouter.use("/:eventId/tickets", ticketsRouter);
eventsRouter.use("/:eventId", participantsRouter);

// Keeps 404s informative when someone hits a removed event id.
eventsRouter.use("/:id", () => {
  throw notFound("Event not found");
});
