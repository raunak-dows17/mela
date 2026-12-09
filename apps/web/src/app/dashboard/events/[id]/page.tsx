"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Ban,
  Check,
  Copy,
  ExternalLink,
  Pencil,
  Trash2,
  Users,
  Wallet,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatRange, toDateInput } from "@/lib/format";
import { hasSectionContent } from "@/lib/sections";
import { EventForm } from "@/components/event-form";
import { useEvent } from "@/components/event-context";
import { useOrg } from "@/components/org-context";
import { Badge, Button, Card, Dialog, Field, Input } from "@/components/ui";
import { useToast } from "@/components/toast";

export default function EventOverviewPage() {
  const { data, refresh } = useEvent();
  const org = useOrg();
  const router = useRouter();
  const toast = useToast();
  const { event, sections, ticketCategories, formFields, counts } = data;

  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [maxRegistrations, setMaxRegistrations] = useState(
    event.maxRegistrations ? String(event.maxRegistrations) : "",
  );
  const [regOpensAt, setRegOpensAt] = useState(toDateInput(event.regOpensAt));
  const [regClosesAt, setRegClosesAt] = useState(toDateInput(event.regClosesAt));
  const [limitsError, setLimitsError] = useState("");

  const seats = ticketCategories.reduce((sum, category) => sum + category.capacity, 0);
  const remaining = Math.max(0, (event.maxRegistrations ?? seats) - counts.registrations);
  const pageReady = sections.some((section) => section.isVisible && hasSectionContent(section));
  const ticketsReady = ticketCategories.length > 0;

  const run = async (label: string, path: string, message: string) => {
    setBusy(label);
    try {
      await api.post(path);
      await refresh();
      toast.success(message);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "That action failed");
    } finally {
      setBusy(null);
    }
  };

  const saveLimits = async () => {
    setLimitsError("");
    setBusy("limits");
    try {
      await api.patch(`/events/${event.id}/limits`, {
        maxRegistrations: maxRegistrations ? Number(maxRegistrations) : null,
        regOpensAt: regOpensAt ? new Date(regOpensAt).toISOString() : null,
        regClosesAt: regClosesAt ? new Date(regClosesAt).toISOString() : null,
      });
      await refresh();
      toast.success("Registration limits saved");
    } catch (error) {
      setLimitsError(error instanceof ApiError ? error.message : "Could not save limits");
    } finally {
      setBusy(null);
    }
  };

  const copyLink = async () => {
    const url = `${window.location.origin}/event/${event.slug}`;
    await navigator.clipboard.writeText(url).catch(() => undefined);
    toast.success("Public link copied");
  };

  const deleteEvent = async () => {
    setBusy("delete");
    try {
      await api.del(`/events/${event.id}`);
      toast.success("Event deleted");
      router.replace("/dashboard/events");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not delete the event");
      setBusy(null);
    }
  };

  const cancelEvent = async () => {
    setBusy("cancel");
    try {
      await api.post(`/events/${event.id}/cancel`);
      await refresh();
      setCancelling(false);
      toast.success("Event cancelled");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not cancel the event");
    } finally {
      setBusy(null);
    }
  };

  const steps = [
    {
      done: Boolean(event.bannerUrl) && event.description.length > 20,
      title: "Event details",
      description: "Name, date, venue and a banner.",
      href: "#details",
      action: "Edit details",
    },
    {
      done: pageReady,
      title: "Landing page",
      description: "Add sections people will read before registering.",
      href: `/dashboard/events/${event.id}/page`,
      action: "Build page",
    },
    {
      done: ticketsReady,
      title: "Ticket categories & limits",
      description: "At least one category with a capacity.",
      href: `/dashboard/events/${event.id}/tickets`,
      action: "Manage tickets",
    },
    {
      done: event.status === "PUBLISHED",
      title: "Publish",
      description: "Make the page live and share the link.",
      href: "#publish",
      action: event.status === "CANCELLED" ? "Review" : "Publish now",
    },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
      <div className="space-y-6">
        <Card className="p-5" id="details">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-medium">Setup</h2>
            <span className="text-xs text-muted">
              {steps.filter((step) => step.done).length} of {steps.length} done
            </span>
          </div>
          <ul className="space-y-3">
            {steps.map((step) => (
              <li key={step.title} className="flex items-start gap-3">
                <span
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                    step.done
                      ? "border-success bg-success/10 text-success"
                      : "border-line text-muted"
                  }`}
                >
                  {step.done ? <Check className="h-3.5 w-3.5" /> : null}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{step.title}</p>
                  <p className="text-xs text-muted">{step.description}</p>
                </div>
                <Link
                  href={step.href}
                  onClick={(clickEvent) => {
                    if (step.href === "#details") {
                      clickEvent.preventDefault();
                      setEditing(true);
                    }
                    if (
                      step.href === "#publish" &&
                      event.status !== "PUBLISHED" &&
                      event.status !== "CANCELLED"
                    ) {
                      clickEvent.preventDefault();
                      void run("publish", `/events/${event.id}/publish`, "Event published");
                    }
                  }}
                  className="shrink-0 text-xs font-medium text-ink underline underline-offset-4"
                >
                  {step.done ? "Review" : step.action}
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="p-5">
            <p className="text-xs uppercase tracking-wider text-muted">Registrations</p>
            <p className="mt-2 text-3xl font-semibold">{counts.registrations}</p>
          </Card>
          <Card className="p-5">
            <p className="text-xs uppercase tracking-wider text-muted">Seats left</p>
            <p className="mt-2 text-3xl font-semibold">{remaining}</p>
          </Card>
          <Card className="p-5">
            <p className="text-xs uppercase tracking-wider text-muted">Capacity</p>
            <p className="mt-2 text-3xl font-semibold">{event.maxRegistrations ?? seats}</p>
          </Card>
        </div>

        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-medium">Tickets</h2>
            <Link
              href={`/dashboard/events/${event.id}/tickets`}
              className="text-sm text-muted hover:text-ink"
            >
              Manage
            </Link>
          </div>
          {ticketCategories.length === 0 ? (
            <p className="text-sm text-muted">No ticket categories yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {ticketCategories.map((ticket) => (
                <li key={ticket.id} className="flex items-center gap-4 py-3">
                  <Wallet className="h-4 w-4 text-muted" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{ticket.name}</p>
                    <p className="text-xs text-muted">{ticket.description || "Free entry"}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-sm">
                    <Users className="h-3.5 w-3.5 text-muted" />
                    {ticket.registered} / {ticket.capacity}
                  </span>
                  <Badge tone={ticket.remaining === 0 ? "warning" : "success"}>
                    {ticket.remaining === 0 ? "Full" : `${ticket.remaining} left`}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="mb-1 text-base font-medium">Registration window</h2>
          <p className="mb-4 text-xs text-muted">
            Registrations also stop automatically when seats run out.
          </p>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Max registrations" htmlFor="maxRegistrations">
              <Input
                id="maxRegistrations"
                type="number"
                min={1}
                placeholder="Unlimited"
                value={maxRegistrations}
                onChange={(inputEvent) => setMaxRegistrations(inputEvent.target.value)}
              />
            </Field>
            <Field label="Opens" htmlFor="regOpensAt">
              <Input
                id="regOpensAt"
                type="datetime-local"
                value={regOpensAt}
                onChange={(inputEvent) => setRegOpensAt(inputEvent.target.value)}
              />
            </Field>
            <Field label="Closes" htmlFor="regClosesAt">
              <Input
                id="regClosesAt"
                type="datetime-local"
                value={regClosesAt}
                onChange={(inputEvent) => setRegClosesAt(inputEvent.target.value)}
              />
            </Field>
          </div>
          {limitsError ? <p className="mt-2 text-xs text-danger">{limitsError}</p> : null}
          <div className="mt-4 flex justify-end">
            <Button variant="secondary" onClick={saveLimits} loading={busy === "limits"}>
              Save limits
            </Button>
          </div>
        </Card>
      </div>

      <div className="space-y-6">
        <Card className="p-5" id="publish">
          <h2 className="text-base font-medium">Publishing</h2>
          <p className="mt-1 text-xs text-muted">
            {event.mode === "ONLINE" ? "Online event" : event.venue ?? "Venue TBA"} ·{" "}
            {formatRange(event.startsAt, event.endsAt)}
          </p>

          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between rounded-md bg-cream px-3 py-2">
              <span className="truncate text-xs text-muted">/event/{event.slug}</span>
              <button
                onClick={copyLink}
                className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy
              </button>
            </div>

            {event.status === "CANCELLED" ? (
              <p className="rounded-md border border-line bg-cream px-3 py-3 text-xs text-muted">
                This event is cancelled. The public page is offline and it cannot be published again.
              </p>
            ) : event.status === "PUBLISHED" ? (
              <>
                <Link href={`/event/${event.slug}`} target="_blank" className="block">
                  <Button variant="secondary" className="w-full">
                    <ExternalLink className="h-4 w-4" />
                    Open public page
                  </Button>
                </Link>
                <Button
                  variant="secondary"
                  className="w-full"
                  loading={busy === "unpublish"}
                  onClick={() => run("unpublish", `/events/${event.id}/unpublish`, "Event unpublished")}
                >
                  Unpublish
                </Button>
              </>
            ) : (
              <Button
                className="w-full"
                loading={busy === "publish"}
                onClick={() => run("publish", `/events/${event.id}/publish`, "Event published")}
              >
                {event.status === "DRAFT" ? "Publish event" : "Publish again"}
              </Button>
            )}

            <Button
              variant={event.registrationClosed ? "secondary" : "ghost"}
              className="w-full"
              disabled={event.status === "CANCELLED"}
              loading={busy === "close"}
              onClick={() =>
                run(
                  "close",
                  `/events/${event.id}/${event.registrationClosed ? "reopen-registration" : "close-registration"}`,
                  event.registrationClosed ? "Registrations reopened" : "Registrations closed",
                )
              }
            >
              {event.registrationClosed ? "Reopen registrations" : "Close registrations"}
            </Button>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-base font-medium">Event details</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Category</dt>
              <dd>{event.category}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Mode</dt>
              <dd>{event.mode === "ONLINE" ? "Online" : "In person"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Form fields</dt>
              <dd>{formFields.length}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Organizer</dt>
              <dd className="truncate">{event.organizerName}</dd>
            </div>
          </dl>

          <Button
            variant="secondary"
            className="mt-4 w-full"
            disabled={event.status === "CANCELLED"}
            onClick={() => setEditing(true)}
          >
            <Pencil className="h-4 w-4" />
            Edit details
          </Button>
        </Card>

        <Card className="p-5">
          <h2 className="text-base font-medium">Danger zone</h2>
          <p className="mt-1 text-xs text-muted">
            {event.status === "CANCELLED"
              ? "This event is cancelled. Registrations already collected stay available to export."
              : event.status === "PUBLISHED"
                ? "Cancel takes the public page offline. Unpublish first if you only want to hide it."
                : "Deleting removes the event, its page and every registration."}
          </p>
          {event.status === "CANCELLED" ? null : (
            <Button
              variant="secondary"
              className="mt-4 w-full"
              onClick={() => setCancelling(true)}
            >
              <Ban className="h-4 w-4" />
              Cancel event
            </Button>
          )}
          <Button
            variant="danger"
            className="mt-2 w-full"
            disabled={event.status === "PUBLISHED"}
            onClick={() => setDeleting(true)}
          >
            <Trash2 className="h-4 w-4" />
            Delete event
          </Button>
        </Card>
      </div>

      <Dialog open={editing} onClose={() => setEditing(false)} title="Edit event details">
        <EventForm
          event={event}
          organizerName={org.name}
          contactEmail={org.email}
          contactPhone={org.phone}
          onSaved={async () => {
            setEditing(false);
            await refresh();
          }}
        />
      </Dialog>

      <Dialog
        open={cancelling}
        onClose={() => setCancelling(false)}
        title="Cancel this event?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCancelling(false)}>
              Keep event
            </Button>
            <Button variant="danger" loading={busy === "cancel"} onClick={cancelEvent}>
              Cancel event
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">
          <strong>{event.name}</strong> will go offline, registrations will stop, and it cannot be
          published again. The {counts.registrations} registrations you already have stay available
          to export. This cannot be undone.
        </p>
      </Dialog>

      <Dialog
        open={deleting}
        onClose={() => setDeleting(false)}
        title="Delete this event?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleting(false)}>
              Cancel
            </Button>
            <Button variant="danger" loading={busy === "delete"} onClick={deleteEvent}>
              Delete event
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">
          This removes <strong>{event.name}</strong> and all {counts.registrations} registrations.
          This cannot be undone.
        </p>
      </Dialog>
    </div>
  );
}
