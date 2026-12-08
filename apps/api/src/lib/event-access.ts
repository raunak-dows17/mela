import { prisma } from "../db.js";
import { notFound } from "./errors.js";
import type { Request } from "express";

export const eventIdParam = (req: Request) => (req.params as Record<string, string>).eventId;

export const param = (req: Request, name: string) => {
  const value = (req.params as Record<string, string | string[]>)[name];
  return Array.isArray(value) ? value[0] : value;
};

export async function getOwnedEvent(organizationId: string, eventId: string) {
  const event = await prisma.event.findFirst({
    where: { id: eventId, organizationId },
  });

  if (!event) throw notFound("Event not found");
  return event;
}
