"use client";

import { createContext, useContext } from "react";
import type {
  EventRecord,
  EventSection,
  FormFieldRecord,
  TicketCategory,
} from "@/lib/types";

export type EventDetail = {
  event: EventRecord;
  sections: EventSection[];
  formFields: FormFieldRecord[];
  ticketCategories: TicketCategory[];
  counts: { registrations: number };
};

const EventContext = createContext<{ data: EventDetail; refresh: () => Promise<void> } | null>(null);

export const EventProvider = EventContext.Provider;

export function useEvent() {
  const value = useContext(EventContext);
  if (!value) throw new Error("useEvent must be used inside an event layout");
  return value;
}
