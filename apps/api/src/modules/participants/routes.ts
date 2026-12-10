import { Router } from "express";
import { Prisma } from "@prisma/client";
import { prisma } from "../../db.js";
import { badRequest } from "../../lib/errors.js";
import { eventIdParam, getOwnedEvent } from "../../lib/event-access.js";
import { requireOrg, validate } from "../../middleware/require-auth.js";
import { csvRow, writeChunk } from "../../lib/csv.js";
import { registrationQuerySchema } from "@mela/shared";
import type { RegistrationQuery } from "../../lib/query-types.js";
import { escapeLike } from "../../lib/search.js";

export const participantsRouter = Router({ mergeParams: true });

function dateRange(query: RegistrationQuery) {
  const range: { gte?: Date; lte?: Date } = {};

  if (query.from) {
    const from = new Date(`${query.from}T00:00:00`);
    if (Number.isNaN(from.getTime())) throw badRequest("Invalid start date");
    range.gte = from;
  }
  if (query.to) {
    const to = new Date(`${query.to}T23:59:59.999`);
    if (Number.isNaN(to.getTime())) throw badRequest("Invalid end date");
    range.lte = to;
  }

  return Object.keys(range).length ? range : undefined;
}

function buildWhere(eventId: string, query: RegistrationQuery): Prisma.RegistrationWhereInput {
  const createdAt = dateRange(query);

  return {
    eventId,
    status: "CONFIRMED",
    ...(query.categoryId ? { ticketCategoryId: query.categoryId } : {}),
    ...(createdAt ? { createdAt } : {}),
    ...(query.q
      ? {
          OR: [
            { name: { contains: escapeLike(query.q), mode: "insensitive" } },
            { email: { contains: escapeLike(query.q), mode: "insensitive" } },
            { phone: { contains: escapeLike(query.q), mode: "insensitive" } },
          ],
        }
      : {}),
  };
}

participantsRouter.get(
  "/registrations",
  validate({ query: registrationQuerySchema }),
  async (req, res) => {
    const event = await getOwnedEvent(requireOrg(req).id, eventIdParam(req));
    const query = res.locals.query as RegistrationQuery;
    const where = buildWhere(event.id, query);

    const [registrations, total, fields] = await Promise.all([
      prisma.registration.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        include: { ticketCategory: { select: { id: true, name: true } } },
      }),
      prisma.registration.count({ where }),
      prisma.formField.findMany({ where: { eventId: event.id }, orderBy: { position: "asc" } }),
    ]);

    res.json({ registrations, total, page: query.page, pageSize: query.pageSize, fields });
  },
);

participantsRouter.get(
  "/registrations/export",
  validate({ query: registrationQuerySchema }),
  async (req, res) => {
    const event = await getOwnedEvent(requireOrg(req).id, eventIdParam(req));
    const query = res.locals.query as RegistrationQuery;
    const where = buildWhere(event.id, query);

    const fields = await prisma.formField.findMany({
      where: { eventId: event.id },
      orderBy: { position: "asc" },
    });

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${event.slug}-participants.csv"`,
    );
    res.write("\uFEFF");
    await writeChunk(
      res,
      csvRow([
        "Registration ID",
        "Name",
        "Email",
        "Phone",
        "Ticket category",
        "Status",
        "Registered at",
        ...fields.map((field) => field.label),
      ]),
    );

    const batchSize = 500;
    let cursor: string | undefined;

    while (!res.destroyed) {
      const batch = await prisma.registration.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: batchSize,
        ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
        include: { ticketCategory: { select: { name: true } } },
      });

      if (batch.length === 0) break;

      let chunk = "";
      for (const registration of batch) {
        const answers = (registration.answers ?? {}) as Record<string, unknown>;
        chunk += csvRow([
          registration.code,
          registration.name,
          registration.email,
          registration.phone,
          registration.ticketCategory.name,
          registration.status,
          registration.createdAt.toISOString(),
          ...fields.map((field) => answers[field.key]),
        ]);
      }

      await writeChunk(res, chunk);

      cursor = batch[batch.length - 1].id;
      if (batch.length < batchSize) break;
    }

    res.end();
  },
);
