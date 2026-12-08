"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { EventForm } from "@/components/event-form";
import { useOrg } from "@/components/org-context";

export default function NewEventPage() {
  const org = useOrg();

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard/events"
          className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          All events
        </Link>
        <h1 className="hero-serif mt-3 text-3xl sm:text-4xl">Create an event</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Start with the basics. After this you can build the landing page, add custom form fields
          and set up ticket categories.
        </p>
      </div>

      <div className="rounded-lg border border-line bg-paper p-5 sm:p-6">
        <EventForm
          organizerName={org.name}
          contactEmail={org.email}
          contactPhone={org.phone}
        />
      </div>
    </div>
  );
}
