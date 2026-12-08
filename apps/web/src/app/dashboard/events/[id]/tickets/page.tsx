"use client";

import { useState } from "react";
import { Pencil, Plus, Ticket, Trash2 } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useEvent } from "@/components/event-context";
import { Badge, Button, Card, Dialog, EmptyState, Field, Input, Textarea } from "@/components/ui";
import { useToast } from "@/components/toast";
import type { TicketCategory } from "@/lib/types";

type Draft = { name: string; description: string; capacity: string };

const emptyDraft: Draft = { name: "", description: "", capacity: "" };

export default function TicketsPage() {
  const { data, refresh } = useEvent();
  const toast = useToast();
  const [editing, setEditing] = useState<TicketCategory | null>(null);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<TicketCategory | null>(null);
  const [error, setError] = useState("");

  const openCreate = () => {
    setDraft(emptyDraft);
    setError("");
    setEditing(null);
    setCreating(true);
  };

  const openEdit = (ticket: TicketCategory) => {
    setDraft({
      name: ticket.name,
      description: ticket.description ?? "",
      capacity: String(ticket.capacity),
    });
    setError("");
    setCreating(false);
    setEditing(ticket);
  };

  const close = () => {
    setCreating(false);
    setEditing(null);
    setError("");
  };

  const save = async () => {
    setSaving(true);
    setError("");
    const payload = {
      name: draft.name,
      description: draft.description,
      capacity: Number(draft.capacity || 0),
    };

    try {
      if (editing) {
        await api.patch(`/events/${data.event.id}/tickets/${editing.id}`, payload);
      } else {
        await api.post(`/events/${data.event.id}/tickets`, payload);
      }
      await refresh();
      toast.success(editing ? "Ticket updated" : "Ticket added");
      close();
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : "Could not save the ticket");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!confirmDelete) return;
    setSaving(true);
    try {
      await api.del(`/events/${data.event.id}/tickets/${confirmDelete.id}`);
      await refresh();
      toast.success("Ticket removed");
      setConfirmDelete(null);
    } catch (requestError) {
      toast.error(
        requestError instanceof ApiError ? requestError.message : "Could not remove the ticket",
      );
    } finally {
      setSaving(false);
    }
  };

  const totalSeats = data.ticketCategories.reduce((sum, ticket) => sum + ticket.capacity, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-medium">Ticket categories</h2>
          <p className="mt-1 text-sm text-muted">
            {data.ticketCategories.length} categories · {totalSeats} seats in total
            {data.event.maxRegistrations
              ? ` · ${data.event.maxRegistrations} max for the event`
              : ""}
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add category
        </Button>
      </div>

      {data.ticketCategories.length === 0 ? (
        <EmptyState
          title="No ticket categories"
          description="Add at least one category so people can pick a pass when they register."
          action={<Button size="sm" onClick={openCreate}>Add category</Button>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.ticketCategories.map((ticket) => {
            const percentage = Math.round((ticket.registered / ticket.capacity) * 100);
            return (
              <Card key={ticket.id} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Ticket className="h-4 w-4 text-muted" />
                      <h3 className="font-medium">{ticket.name}</h3>
                      <Badge tone={ticket.remaining === 0 ? "warning" : "success"}>
                        {ticket.remaining === 0 ? "Full" : `${ticket.remaining} left`}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm text-muted">
                      {ticket.description || "No description"}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      onClick={() => openEdit(ticket)}
                      className="rounded-md p-2 text-muted hover:bg-line/40 hover:text-ink"
                      aria-label={`Edit ${ticket.name}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setConfirmDelete(ticket)}
                      className="rounded-md p-2 text-muted hover:bg-accent-soft hover:text-danger"
                      aria-label={`Delete ${ticket.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 space-y-1.5">
                  <div className="flex justify-between text-xs text-muted">
                    <span>
                      {ticket.registered} registered of {ticket.capacity}
                    </span>
                    <span>{percentage}%</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-line/70">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{ width: `${Math.min(100, percentage)}%` }}
                    />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog
        open={creating || Boolean(editing)}
        onClose={close}
        title={editing ? "Edit ticket category" : "New ticket category"}
        footer={
          <>
            <Button variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button onClick={save} loading={saving}>
              Save category
            </Button>
          </>
        }
      >
        <Field label="Name" htmlFor="ticket-name" error={error || undefined}>
          <Input
            id="ticket-name"
            placeholder="Student Pass"
            value={draft.name}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
          />
        </Field>
        <Field label="Description" htmlFor="ticket-description">
          <Textarea
            id="ticket-description"
            rows={2}
            placeholder="Who is this ticket for?"
            value={draft.description}
            onChange={(event) => setDraft({ ...draft, description: event.target.value })}
          />
        </Field>
        <Field
          label="Capacity"
          htmlFor="ticket-capacity"
          hint="Total seats available in this category."
        >
          <Input
            id="ticket-capacity"
            type="number"
            min={editing?.registered ?? 1}
            value={draft.capacity}
            onChange={(event) => setDraft({ ...draft, capacity: event.target.value })}
          />
        </Field>
      </Dialog>

      <Dialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Remove this category?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" loading={saving} onClick={remove}>
              Remove
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">
          {confirmDelete?.registered
            ? `${confirmDelete.registered} people already hold this ticket, so it cannot be removed.`
            : "No registrations use this category yet, so it can be removed safely."}
        </p>
      </Dialog>
    </div>
  );
}
