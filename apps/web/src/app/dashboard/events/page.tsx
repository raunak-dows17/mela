"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, MapPin, Plus, Search, Users, Video } from "lucide-react";
import { api } from "@/lib/api";
import { formatDate, statusLabel } from "@/lib/format";
import type { EventSummary } from "@/lib/types";
import { Badge, Button, Card, EmptyState, Input, Select, Skeleton } from "@/components/ui";
import { useToast } from "@/components/toast";

export default function EventsPage() {
  const toast = useToast();
  const [events, setEvents] = useState<EventSummary[] | null>(null);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 12;
  const pages = Math.max(1, Math.ceil(total / pageSize));

  useEffect(() => {
    setEvents(null);
    api
      .get<{ events: EventSummary[]; total: number }>(
        `/events?${new URLSearchParams({ q: query, status, page: String(page) })}`,
      )
      .then((response) => {
        setEvents(response.events);
        setTotal(response.total);
      })
      .catch(() => toast.error("Could not load events"));
  }, [query, status, page, toast]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">Events</p>
          <h1 className="hero-serif mt-1 text-3xl sm:text-4xl">
            {total} {total === 1 ? "event" : "events"}
          </h1>
        </div>
        <Link href="/dashboard/events/new">
          <Button>
            <Plus className="h-4 w-4" />
            Create event
          </Button>
        </Link>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <form
          className="flex flex-1 gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            setPage(1);
            setQuery(search.trim());
          }}
        >
          <Input
            placeholder="Search events by name"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <Button type="submit" variant="secondary">
            <Search className="h-4 w-4" />
            <span className="hidden sm:inline">Search</span>
          </Button>
        </form>

        <Select
          value={status}
          onChange={(event) => {
            setPage(1);
            setStatus(event.target.value);
          }}
          className="sm:w-48"
        >
          <option value="">All statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="PUBLISHED">Published</option>
          <option value="UNPUBLISHED">Unpublished</option>
          <option value="CANCELLED">Cancelled</option>
        </Select>
      </div>

      {!events ? (
        <div className="grid gap-5 md:grid-cols-2">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      ) : events.length === 0 ? (
        <EmptyState
          title="No events found"
          description={
            query || status
              ? "Try a different search or status filter."
              : "Create an event, build the page, and open registrations."
          }
          action={
            <Link href="/dashboard/events/new">
              <Button size="sm">Create event</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {events.map((event) => {
            const seats = event.capacity ?? event.seats;
            const percentage = seats > 0 ? Math.min(100, Math.round((event.registrations / seats) * 100)) : 0;

            return (
              <Link key={event.id} href={`/dashboard/events/${event.id}`}>
                <Card className="group h-full overflow-hidden transition-colors hover:border-ink/30">
                  <div className="relative h-36 bg-line/50">
                    {event.bannerUrl ? (
                      <img src={event.bannerUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full items-center justify-center bg-gradient-to-br from-line/60 to-accent-soft">
                        <CalendarDays className="h-8 w-8 text-muted/60" />
                      </div>
                    )}
                    <div className="absolute left-3 top-3">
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
                    </div>
                  </div>

                  <div className="space-y-3 p-5">
                    <div>
                      <p className="text-xs uppercase tracking-wider text-muted">{event.category}</p>
                      <h2 className="mt-1 text-lg font-medium leading-snug group-hover:underline">
                        {event.name}
                      </h2>
                    </div>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="h-3.5 w-3.5" />
                        {formatDate(event.startsAt)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        {event.mode === "ONLINE" ? (
                          <Video className="h-3.5 w-3.5" />
                        ) : (
                          <MapPin className="h-3.5 w-3.5" />
                        )}
                        {event.mode === "ONLINE" ? "Online" : event.venue ?? "Venue TBA"}
                      </span>
                    </div>

                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1 text-muted">
                          <Users className="h-3.5 w-3.5" />
                          {event.registrations} registered
                        </span>
                        <span className="text-muted">{seats} seats</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-line/70">
                        <div
                          className="h-full rounded-full bg-accent"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      {events && total > pageSize ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted">
            Page {page} of {pages} · {total} events
          </p>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= pages}
              onClick={() => setPage((value) => Math.min(pages, value + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
