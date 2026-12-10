import type { Event, Registration, TicketCategory } from "@prisma/client";
import type { RegistrationState } from "@mela/shared";
import { prisma } from "../../db.js";

export type Counts = {
  total: number;
  byCategory: Map<string, number>;
};

export async function getRegistrationCounts(eventId: string): Promise<Counts> {
  const grouped = await prisma.registration.groupBy({
    by: ["ticketCategoryId"],
    where: { eventId, status: "CONFIRMED" },
    _count: { _all: true },
  });

  const byCategory = new Map<string, number>();
  let total = 0;

  for (const row of grouped) {
    byCategory.set(row.ticketCategoryId, row._count._all);
    total += row._count._all;
  }

  return { total, byCategory };
}

type EventWindow = Pick<
  Event,
  "status" | "registrationClosed" | "regOpensAt" | "regClosesAt" | "maxRegistrations" | "endsAt"
>;

export function registrationState(
  event: EventWindow,
  categories: Pick<TicketCategory, "id" | "capacity">[],
  counts: Counts,
  now = new Date(),
): RegistrationState {
  if (event.status === "CANCELLED") return "CANCELLED";
  if (event.status !== "PUBLISHED" || event.registrationClosed) return "CLOSED";
  if (event.regOpensAt && now < event.regOpensAt) return "NOT_STARTED";
  if (event.regClosesAt && now > event.regClosesAt) return "CLOSED";
  // A finished event should not keep taking registrations just because no
  // explicit registration window was set.
  if (now > event.endsAt) return "CLOSED";

  if (event.maxRegistrations && counts.total >= event.maxRegistrations) return "SOLD_OUT";

  if (categories.length > 0) {
    const allCategoriesFull = categories.every(
      (category) => (counts.byCategory.get(category.id) ?? 0) >= category.capacity,
    );
    if (allCategoriesFull) return "SOLD_OUT";
  }

  return "OPEN";
}

export function withSeats(
  categories: TicketCategory[],
  counts: Counts,
) {
  return categories.map((category) => {
    const registered = counts.byCategory.get(category.id) ?? 0;
    return {
      ...category,
      registered,
      remaining: Math.max(0, category.capacity - registered),
    };
  });
}

export function publicEvent(event: Event) {
  return {
    id: event.id,
    name: event.name,
    slug: event.slug,
    description: event.description,
    category: event.category,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    mode: event.mode,
    venue: event.venue,
    onlineUrl: event.onlineUrl,
    organizerName: event.organizerName,
    contactEmail: event.contactEmail,
    contactPhone: event.contactPhone,
    bannerUrl: event.bannerUrl,
    logoUrl: event.logoUrl,
    template: event.template,
    accentColor: event.accentColor,
    fontFamily: event.fontFamily,
    status: event.status,
    // The public page needs these to explain *why* registration is closed.
    regOpensAt: event.regOpensAt,
    regClosesAt: event.regClosesAt,
    maxRegistrations: event.maxRegistrations,
    registrationClosed: event.registrationClosed,
    publishedAt: event.publishedAt,
  };
}

export function registrationSummary(registration: Registration) {
  return {
    id: registration.id,
    code: registration.code,
    name: registration.name,
    email: registration.email,
    phone: registration.phone,
    answers: registration.answers,
    status: registration.status,
    createdAt: registration.createdAt,
  };
}
