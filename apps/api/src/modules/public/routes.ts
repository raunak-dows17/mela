import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { Prisma } from "@prisma/client";
import QRCode from "qrcode";
import { prisma } from "../../db.js";
import { badRequest, conflict, notFound } from "../../lib/errors.js";
import { param } from "../../lib/event-access.js";
import { registrationCode } from "../../lib/codes.js";
import { sendConfirmationEmail } from "../../lib/mailer.js";
import { env } from "../../env.js";
import {
  buildAnswersSchema,
  registrationCoreSchema,
  type FieldType,
} from "@mela/shared";
import {
  getRegistrationCounts,
  publicEvent,
  registrationState,
  withSeats,
} from "../events/service.js";

export const publicRouter = Router();

const registerLimiter = rateLimit({
  windowMs: 60_000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: { message: "Too many attempts. Please wait a minute." } },
});

const emailDate = (date: Date) =>
  new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(date);

publicRouter.get("/events/:slug", async (req, res) => {
  const event = await prisma.event.findUnique({
    where: { slug: param(req, "slug") },
    include: {
      organization: { select: { name: true, logoUrl: true, description: true } },
      sections: { where: { isVisible: true }, orderBy: { position: "asc" } },
      formFields: { orderBy: { position: "asc" } },
      ticketCategories: { orderBy: { position: "asc" } },
    },
  });

  if (!event || event.status !== "PUBLISHED") throw notFound("Event not found");

  const counts = await getRegistrationCounts(event.id);
  const tickets = withSeats(event.ticketCategories, counts);
  const categorySeats = event.ticketCategories.reduce((sum, c) => sum + c.capacity, 0);
  const seatsRemaining = Math.max(
    0,
    Math.min(
      event.maxRegistrations ? event.maxRegistrations - counts.total : Infinity,
      categorySeats - counts.total,
    ),
  );

  res.json({
    event: publicEvent(event),
    organization: event.organization,
    sections: event.sections,
    formFields: event.formFields,
    tickets,
    state: registrationState(event, event.ticketCategories, counts),
    seatsRemaining,
  });
});

publicRouter.post("/events/:slug/register", registerLimiter, async (req, res) => {
  const event = await prisma.event.findUnique({ where: { slug: param(req, "slug") } });
  if (!event || event.status !== "PUBLISHED") throw notFound("Event not found");

  const input = registrationCoreSchema.parse(req.body);
  const fields = await prisma.formField.findMany({
    where: { eventId: event.id },
    orderBy: { position: "asc" },
  });

  const answers = buildAnswersSchema(
    fields.map((field) => ({
      key: field.key,
      type: field.type as FieldType,
      isRequired: field.isRequired,
      options: Array.isArray(field.options) ? (field.options as string[]) : null,
    })),
  ).parse(req.body.answers ?? {});

  const category = await prisma.ticketCategory.findFirst({
    where: { id: input.ticketCategoryId, eventId: event.id },
  });
  if (!category) throw badRequest("Choose a valid ticket category");

  const booking = await prisma
    .$transaction(async (tx) => {
      // Serialise registrations for this event so two people cannot take the last seat.
      await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${event.id} FOR UPDATE`;
      const fresh = await tx.event.findUniqueOrThrow({ where: { id: event.id } });

      if (fresh.status !== "PUBLISHED") throw badRequest("Registration is not open");
      if (fresh.registrationClosed) throw badRequest("Registration is closed");
      const now = new Date();
      if (fresh.regOpensAt && now < fresh.regOpensAt) {
        throw badRequest("Registration has not opened yet");
      }
      if (fresh.regClosesAt && now > fresh.regClosesAt) {
        throw badRequest("Registration has closed");
      }
      if (now > fresh.endsAt) {
        throw badRequest("This event has already ended");
      }

      // Read the category again under the lock: its capacity or name may have
      // changed since the request started.
      const ownedCategory = await tx.ticketCategory.findFirst({
        where: { id: category.id, eventId: fresh.id },
      });
      if (!ownedCategory) throw badRequest("Choose a valid ticket category");

      const [eventCount, categoryCount, duplicate] = await Promise.all([
        tx.registration.count({ where: { eventId: fresh.id, status: "CONFIRMED" } }),
        tx.registration.count({
          where: { ticketCategoryId: ownedCategory.id, status: "CONFIRMED" },
        }),
        tx.registration.findFirst({
          where: { eventId: fresh.id, email: input.email, status: "CONFIRMED" },
          select: { id: true },
        }),
      ]);

      if (duplicate) throw conflict("This email is already registered for this event");
      if (fresh.maxRegistrations && eventCount >= fresh.maxRegistrations) {
        throw conflict("This event is full");
      }
      if (categoryCount >= ownedCategory.capacity) {
        throw conflict("This ticket category is sold out");
      }

      const registration = await tx.registration.create({
        data: {
          eventId: fresh.id,
          ticketCategoryId: ownedCategory.id,
          code: registrationCode(),
          name: input.name,
          email: input.email,
          phone: input.phone || null,
          answers: answers as Prisma.InputJsonValue,
        },
      });

      return { created: registration, bookedCategory: ownedCategory };
    })
    .catch((error) => {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw conflict("This email is already registered for this event");
      }
      throw error;
    });

  const { created, bookedCategory } = booking;

  const confirmationUrl = `${env.WEB_URL}/event/${event.slug}/registered/${created.code}`;
  void sendConfirmationEmail({
    to: created.email,
    name: created.name,
    eventName: event.name,
    eventDate: emailDate(event.startsAt),
    venue: event.venue ?? "Online",
    category: bookedCategory.name,
    code: created.code,
    confirmationUrl,
    // Served through the web origin so the image is a normal https URL; most
    // mail clients refuse to load data: URIs.
    qrUrl: `${env.WEB_URL}/api/public/registrations/${created.code}/qr`,
  }).catch((error) => console.error("confirmation email failed:", error));

  res.status(201).json({ code: created.code, slug: event.slug });
});

// Pass pages and QR images are opened from confirmation emails, so they must be
// embeddable from another origin. Helmet's default CORP header would block that.
publicRouter.use("/registrations", (_req, res, next) => {
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  next();
});

publicRouter.get("/registrations/:code/qr", async (req, res) => {
  const registration = await prisma.registration.findUnique({
    where: { code: param(req, "code").toUpperCase() },
    select: { code: true },
  });
  if (!registration) throw notFound("Registration not found");

  const png = await QRCode.toBuffer(registration.code, { margin: 1, width: 320 });
  res
    .type("png")
    .set("Cache-Control", "public, max-age=31536000, immutable")
    .send(png);
});

publicRouter.get("/registrations/:code", async (req, res) => {
  const registration = await prisma.registration.findUnique({
    where: { code: param(req, "code").toUpperCase() },
    include: {
      event: { select: { id: true, name: true, slug: true, startsAt: true, endsAt: true, venue: true, mode: true, onlineUrl: true, organizerName: true } },
      ticketCategory: { select: { name: true } },
    },
  });

  if (!registration) throw notFound("Registration not found");

  res.json({
    registration: {
      code: registration.code,
      name: registration.name,
      email: registration.email,
      status: registration.status,
      createdAt: registration.createdAt,
    },
    event: registration.event,
    ticketCategory: registration.ticketCategory,
  });
});
