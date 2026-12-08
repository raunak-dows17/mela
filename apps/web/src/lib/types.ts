import type { EventStatus, FieldType, SectionType, Template } from "@mela/shared";

export type Organization = {
  id: string;
  name: string;
  email: string;
  phone: string;
  logoUrl: string | null;
  description: string | null;
};

export type EventRecord = {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  startsAt: string;
  endsAt: string;
  mode: "ONLINE" | "OFFLINE";
  venue: string | null;
  onlineUrl: string | null;
  organizerName: string;
  contactEmail: string;
  contactPhone: string;
  bannerUrl: string | null;
  logoUrl: string | null;
  status: EventStatus;
  regOpensAt: string | null;
  regClosesAt: string | null;
  maxRegistrations: number | null;
  registrationClosed: boolean;
  template: Template;
  accentColor: string;
  fontFamily: "serif" | "sans";
  publishedAt: string | null;
};

export type EventSection = {
  id: string;
  type: SectionType;
  position: number;
  isVisible: boolean;
  content: unknown;
};

export type FormFieldRecord = {
  id: string;
  key: string;
  label: string;
  type: FieldType;
  isRequired: boolean;
  placeholder: string | null;
  options: string[] | null;
  position: number;
};

export type TicketCategory = {
  id: string;
  name: string;
  description: string | null;
  capacity: number;
  position: number;
  registered: number;
  remaining: number;
};

export type EventSummary = {
  id: string;
  name: string;
  slug: string;
  status: EventStatus;
  startsAt: string;
  endsAt: string;
  mode: "ONLINE" | "OFFLINE";
  venue: string | null;
  bannerUrl: string | null;
  category: string;
  registrationClosed: boolean;
  registrations: number;
  capacity: number | null;
  seats: number;
};

export type RegistrationRow = {
  id: string;
  code: string;
  name: string;
  email: string;
  phone: string | null;
  answers: Record<string, unknown>;
  status: "CONFIRMED" | "CANCELLED";
  createdAt: string;
  ticketCategory: { id: string; name: string };
};

export type DashboardSummary = {
  totals: { events: number; activeEvents: number; registrations: number };
  upcoming: EventSummary[];
  past: EventSummary[];
  recent: { id: string; name: string; email: string; createdAt: string; event: { name: string; slug: string } }[];
};

export type PublicEventResponse = {
  event: EventRecord;
  organization: { name: string; logoUrl: string | null; description: string | null };
  sections: EventSection[];
  formFields: FormFieldRecord[];
  tickets: TicketCategory[];
  state: "OPEN" | "NOT_STARTED" | "CLOSED" | "SOLD_OUT" | "CANCELLED";
  seatsRemaining: number;
};
