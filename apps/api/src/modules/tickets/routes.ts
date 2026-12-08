import { Router } from "express";
import { Prisma } from "@prisma/client";
import { prisma } from "../../db.js";
import { badRequest, conflict } from "../../lib/errors.js";
import { eventIdParam, getOwnedEvent, param } from "../../lib/event-access.js";
import { requireOrg, validate } from "../../middleware/require-auth.js";
import { ticketSchema } from "@mela/shared";
import { getRegistrationCounts } from "../events/service.js";

export const ticketsRouter = Router({ mergeParams: true });

ticketsRouter.get("/", async (req, res) => {
  const event = await getOwnedEvent(requireOrg(req).id, eventIdParam(req));
  const [categories, counts] = await Promise.all([
    prisma.ticketCategory.findMany({ where: { eventId: event.id }, orderBy: { position: "asc" } }),
    getRegistrationCounts(event.id),
  ]);

  res.json({
    tickets: categories.map((category) => ({
      ...category,
      registered: counts.byCategory.get(category.id) ?? 0,
      remaining: Math.max(0, category.capacity - (counts.byCategory.get(category.id) ?? 0)),
    })),
  });
});

ticketsRouter.post("/", validate({ body: ticketSchema }), async (req, res) => {
  const event = await getOwnedEvent(requireOrg(req).id, eventIdParam(req));
  const input = req.body as { name: string; description?: string; capacity: number };

  const last = await prisma.ticketCategory.findFirst({
    where: { eventId: event.id },
    orderBy: { position: "desc" },
    select: { position: true },
  });

  try {
    const ticket = await prisma.ticketCategory.create({
      data: {
        eventId: event.id,
        name: input.name,
        description: input.description || null,
        capacity: input.capacity,
        position: (last?.position ?? -1) + 1,
      },
    });
    res.status(201).json({ ticket });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw conflict("A ticket category with this name already exists");
    }
    throw error;
  }
});

ticketsRouter.patch("/:ticketId", validate({ body: ticketSchema }), async (req, res) => {
  const event = await getOwnedEvent(requireOrg(req).id, eventIdParam(req));
  const ticket = await prisma.ticketCategory.findFirst({
    where: { id: param(req, "ticketId"), eventId: event.id },
  });
  if (!ticket) throw badRequest("Ticket category not found");

  const input = req.body as { name: string; description?: string; capacity: number };
  const counts = await getRegistrationCounts(event.id);
  const registered = counts.byCategory.get(ticket.id) ?? 0;

  if (input.capacity < registered) {
    throw badRequest(`${registered} people already hold this ticket, capacity cannot go lower`);
  }

  const updated = await prisma.ticketCategory.update({
    where: { id: ticket.id },
    data: {
      name: input.name,
      description: input.description || null,
      capacity: input.capacity,
    },
  });

  res.json({ ticket: updated });
});

ticketsRouter.delete("/:ticketId", async (req, res) => {
  const event = await getOwnedEvent(requireOrg(req).id, eventIdParam(req));
  const ticket = await prisma.ticketCategory.findFirst({
    where: { id: param(req, "ticketId"), eventId: event.id },
  });
  if (!ticket) throw badRequest("Ticket category not found");

  const used = await prisma.registration.count({ where: { ticketCategoryId: ticket.id } });
  if (used > 0) throw badRequest("This ticket already has registrations and cannot be removed");

  await prisma.ticketCategory.delete({ where: { id: ticket.id } });
  res.json({ ok: true });
});
