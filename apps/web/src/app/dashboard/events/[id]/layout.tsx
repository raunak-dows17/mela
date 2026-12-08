"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { ArrowLeft, ExternalLink, Eye } from "lucide-react";
import { api } from "@/lib/api";
import { formatRange, statusLabel } from "@/lib/format";
import type { EventDetail } from "@/components/event-context";
import { EventProvider } from "@/components/event-context";
import { Badge, cn } from "@/components/ui";
import { useToast } from "@/components/toast";

const tabs = [
  { href: "", label: "Overview" },
  { href: "/page", label: "Page" },
  { href: "/form", label: "Form" },
  { href: "/tickets", label: "Tickets" },
  { href: "/participants", label: "Participants" },
];

export default function EventLayout({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();
  const [data, setData] = useState<EventDetail | null>(null);

  const load = useCallback(async () => {
    const response = await api.get<EventDetail>(`/events/${id}`);
    setData(response);
  }, [id]);

  const refresh = useCallback(async () => {
    await load().catch(() => undefined);
  }, [load]);

  useEffect(() => {
    load().catch(() => {
      toast.error("Event not found");
      router.replace("/dashboard/events");
    });
  }, [load, router, toast]);

  if (!data) {
    return (
      <div className="space-y-4">
        <div className="h-4 w-24 animate-pulse rounded bg-line" />
        <div className="h-10 w-2/3 animate-pulse rounded bg-line" />
        <div className="h-64 animate-pulse rounded-lg bg-line/60" />
      </div>
    );
  }

  const { event } = data;
  const base = `/dashboard/events/${event.id}`;

  return (
    <EventProvider value={{ data, refresh }}>
      <div className="space-y-6">
        <div>
          <Link
            href="/dashboard/events"
            className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" />
            All events
          </Link>

          <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="hero-serif truncate text-3xl sm:text-4xl">{event.name}</h1>
                <Badge
                  tone={
                    event.status === "PUBLISHED"
                      ? "success"
                      : event.status === "DRAFT"
                        ? "warning"
                        : "neutral"
                  }
                >
                  {statusLabel(event.status)}
                </Badge>
                {event.registrationClosed ? <Badge tone="accent">Registration closed</Badge> : null}
              </div>
              <p className="mt-2 text-sm text-muted">
                {formatRange(event.startsAt, event.endsAt)} ·{" "}
                {event.mode === "ONLINE" ? "Online" : event.venue ?? "Venue TBA"}
              </p>
            </div>

            <div className="flex gap-2">
              <Link
                href={`${base}/preview`}
                className="inline-flex h-9 items-center gap-2 rounded-md border border-line bg-paper px-3 text-sm hover:border-ink/40"
              >
                <Eye className="h-4 w-4" />
                Preview
              </Link>
              {event.status === "PUBLISHED" ? (
                <Link
                  href={`/event/${event.slug}`}
                  target="_blank"
                  className="inline-flex h-9 items-center gap-2 rounded-md bg-ink px-3 text-sm text-cream hover:bg-ink/90"
                >
                  <ExternalLink className="h-4 w-4" />
                  Public page
                </Link>
              ) : null}
            </div>
          </div>

          <nav className="mt-6 flex gap-1 overflow-x-auto border-b border-line pb-px">
            {tabs.map((tab) => {
              const href = `${base}${tab.href}`;
              const active = tab.href === "" ? pathname === base : pathname.startsWith(href);
              return (
                <Link
                  key={tab.href}
                  href={href}
                  className={cn(
                    "whitespace-nowrap border-b-2 px-3 py-2 text-sm",
                    active
                      ? "border-ink font-medium text-ink"
                      : "border-transparent text-muted hover:text-ink",
                  )}
                >
                  {tab.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {children}
      </div>
    </EventProvider>
  );
}
