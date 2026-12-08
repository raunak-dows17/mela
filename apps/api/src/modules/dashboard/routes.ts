import { Router } from "express";
import { prisma } from "../../db.js";
import { requireOrg } from "../../middleware/require-auth.js";

export const dashboardRouter = Router();

dashboardRouter.get("/summary", async (req, res) => {
  const orgId = requireOrg(req).id;
  const now = new Date();

  const [events, activeEvents, registrations, upcoming, past, recent] = await Promise.all([
    prisma.event.count({ where: { organizationId: orgId } }),
    prisma.event.count({
      where: { organizationId: orgId, status: "PUBLISHED", endsAt: { gte: now } },
    }),
    prisma.registration.count({
      where: { status: "CONFIRMED", event: { organizationId: orgId } },
    }),
    prisma.event.findMany({
      where: {
        organizationId: orgId,
        status: { in: ["DRAFT", "PUBLISHED"] },
        startsAt: { gte: now },
      },
      orderBy: { startsAt: "asc" },
      take: 5,
      include: {
        _count: { select: { registrations: { where: { status: "CONFIRMED" } } } },
        ticketCategories: { select: { capacity: true } },
      },
    }),
    prisma.event.findMany({
      where: { organizationId: orgId, startsAt: { lt: now } },
      orderBy: { startsAt: "desc" },
      take: 5,
      include: {
        _count: { select: { registrations: { where: { status: "CONFIRMED" } } } },
        ticketCategories: { select: { capacity: true } },
      },
    }),
    prisma.registration.findMany({
      where: { status: "CONFIRMED", event: { organizationId: orgId } },
      orderBy: { createdAt: "desc" },
      take: 6,
      include: { event: { select: { name: true, slug: true } } },
    }),
  ]);

  const shape = (event: (typeof upcoming)[number]) => ({
    id: event.id,
    name: event.name,
    slug: event.slug,
    status: event.status,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    mode: event.mode,
    venue: event.venue,
    bannerUrl: event.bannerUrl,
    registrations: event._count.registrations,
    capacity: event.ticketCategories.reduce((sum, category) => sum + category.capacity, 0),
  });

  res.json({
    totals: { events, activeEvents, registrations },
    upcoming: upcoming.map(shape),
    past: past.map(shape),
    recent: recent.map((registration) => ({
      id: registration.id,
      name: registration.name,
      email: registration.email,
      createdAt: registration.createdAt,
      event: registration.event,
    })),
  });
});
