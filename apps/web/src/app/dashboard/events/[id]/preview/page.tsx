"use client";

import { useEvent } from "@/components/event-context";
import { useOrg } from "@/components/org-context";
import { EventPageView } from "@/components/event-page/event-page-view";
import type { PublicEventResponse } from "@/lib/types";

export default function PreviewPage() {
  const { data } = useEvent();
  const org = useOrg();

  const seatsRemaining = Math.max(
    0,
    data.ticketCategories.reduce((sum, ticket) => sum + ticket.remaining, 0),
  );

  const view: PublicEventResponse = {
    event: data.event,
    organization: { name: org.name, logoUrl: org.logoUrl, description: org.description },
    sections: data.sections,
    formFields: data.formFields,
    tickets: data.ticketCategories,
    state: "OPEN",
    seatsRemaining,
  };

  return <EventPageView data={view} preview />;
}
