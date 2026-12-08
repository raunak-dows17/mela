"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, Plus, Users } from "lucide-react";
import { api } from "@/lib/api";
import { formatDate, formatDateTime, statusLabel } from "@/lib/format";
import type { DashboardSummary } from "@/lib/types";
import { Badge, Button, Card, EmptyState, Skeleton } from "@/components/ui";
import { useOrg } from "@/components/org-context";
import { useToast } from "@/components/toast";

function Stat({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <Card className="p-5">
      <p className="text-xs font-medium uppercase tracking-wider text-muted">{label}</p>
      <p className="mt-2 text-3xl font-semibold tracking-tight">{value}</p>
      <p className="mt-1 text-xs text-muted">{hint}</p>
    </Card>
  );
}

export default function DashboardPage() {
  const org = useOrg();
  const toast = useToast();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);

  useEffect(() => {
    api
      .get<DashboardSummary>("/dashboard/summary")
      .then(setSummary)
      .catch(() => toast.error("Could not load the dashboard"));
  }, [toast]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">Overview</p>
          <h1 className="hero-serif mt-1 text-3xl sm:text-4xl">{org.name}</h1>
        </div>
        <Link href="/dashboard/events/new">
          <Button>
            <Plus className="h-4 w-4" />
            Create event
          </Button>
        </Link>
      </div>

      {!summary ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          <Stat label="Events created" value={summary.totals.events} hint="All time" />
          <Stat
            label="Active events"
            value={summary.totals.activeEvents}
            hint="Published and not finished yet"
          />
          <Stat
            label="Registrations"
            value={summary.totals.registrations}
            hint="Confirmed across all events"
          />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-medium">Upcoming events</h2>
            <Link href="/dashboard/events" className="text-sm text-muted hover:text-ink">
              View all
            </Link>
          </div>

          {!summary ? (
            <div className="space-y-3">
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
            </div>
          ) : summary.upcoming.length === 0 ? (
            <EmptyState
              title="No upcoming events"
              description="Create your first event and share the public page with your audience."
              action={
                <Link href="/dashboard/events/new">
                  <Button size="sm">Create event</Button>
                </Link>
              }
            />
          ) : (
            <ul className="divide-y divide-line">
              {summary.upcoming.map((event) => (
                <li key={event.id}>
                  <Link
                    href={`/dashboard/events/${event.id}`}
                    className="group flex items-center gap-4 py-3"
                  >
                    <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-md bg-cream">
                      <span className="text-[10px] uppercase tracking-wider text-muted">
                        {new Date(event.startsAt).toLocaleString("en-IN", { month: "short" })}
                      </span>
                      <span className="text-lg font-semibold leading-none">
                        {new Date(event.startsAt).getDate()}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-medium group-hover:underline">
                          {event.name}
                        </p>
                        <Badge tone={event.status === "PUBLISHED" ? "success" : "warning"}>
                          {statusLabel(event.status)}
                        </Badge>
                      </div>
                      <p className="mt-1 truncate text-xs text-muted">
                        {formatDate(event.startsAt)} ·{" "}
                        {event.mode === "ONLINE" ? "Online" : event.venue ?? "Venue to be announced"}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium">{event.registrations}</p>
                      <p className="text-xs text-muted">
                        of {event.capacity ?? event.seats} seats
                      </p>
                    </div>
                    <ArrowUpRight className="hidden h-4 w-4 text-muted sm:block" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 text-base font-medium">Recent registrations</h2>
          {!summary ? (
            <div className="space-y-3">
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
            </div>
          ) : summary.recent.length === 0 ? (
            <p className="py-6 text-sm text-muted">Registrations will show up here.</p>
          ) : (
            <ul className="space-y-3">
              {summary.recent.map((entry) => (
                <li key={entry.id} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-line/70 text-xs font-medium">
                    {entry.name.slice(0, 1)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{entry.name}</p>
                    <p className="truncate text-xs text-muted">{entry.event.name}</p>
                  </div>
                  <p className="shrink-0 text-xs text-muted">
                    {new Date(entry.createdAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                    })}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {summary && summary.past.length > 0 ? (
        <Card className="p-5">
          <h2 className="mb-4 text-base font-medium">Past events</h2>
          <ul className="divide-y divide-line">
            {summary.past.map((event) => (
              <li key={event.id}>
                <Link
                  href={`/dashboard/events/${event.id}`}
                  className="flex items-center gap-4 py-3 text-sm"
                >
                  <CalendarDays className="h-4 w-4 text-muted" />
                  <span className="min-w-0 flex-1 truncate font-medium">{event.name}</span>
                  <span className="hidden text-muted sm:block">{formatDate(event.startsAt)}</span>
                  <span className="flex items-center gap-1 text-muted">
                    <Users className="h-3.5 w-3.5" />
                    {event.registrations}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}
