"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, Search, SlidersHorizontal, X } from "lucide-react";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useEvent } from "@/components/event-context";
import { Button, Card, Dialog, EmptyState, Field, Input, Select, Skeleton } from "@/components/ui";
import { useToast } from "@/components/toast";
import type { FormFieldRecord, RegistrationRow } from "@/lib/types";

type Response = {
  registrations: RegistrationRow[];
  total: number;
  page: number;
  pageSize: number;
  fields: FormFieldRecord[];
};

export default function ParticipantsPage() {
  const { data } = useEvent();
  const toast = useToast();
  const [response, setResponse] = useState<Response | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<RegistrationRow | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const params = useMemo(() => {
    const values = new URLSearchParams({ page: String(page), pageSize: "20" });
    if (query) values.set("q", query);
    if (categoryId) values.set("categoryId", categoryId);
    if (from) values.set("from", from);
    if (to) values.set("to", to);
    return values;
  }, [page, query, categoryId, from, to]);

  useEffect(() => {
    setLoading(true);
    api
      .get<Response>(`/events/${data.event.id}/registrations?${params.toString()}`)
      .then(setResponse)
      .catch(() => toast.error("Could not load participants"))
      .finally(() => setLoading(false));
  }, [data.event.id, params, toast]);

  const resetFilters = () => {
    setSearch("");
    setCategoryId("");
    setFrom("");
    setTo("");
    setPage(1);
  };

  const answers = (registration: RegistrationRow) =>
    data.formFields
      .map((field) => ({
        label: field.label,
        value: registration.answers?.[field.key],
      }))
      .filter((entry) => entry.value !== undefined && entry.value !== "" && entry.value !== null);

  const hasFilters = Boolean(query || categoryId || from || to);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-medium">Participants</h2>
          <p className="mt-1 text-sm text-muted">
            {response ? `${response.total} confirmed registrations` : "Loading..."}
          </p>
        </div>
        <a
          href={`/api/events/${data.event.id}/registrations/export?${params.toString()}`}
          className="inline-flex h-11 items-center gap-2 rounded-md border border-line bg-paper px-4 text-sm hover:border-ink/40"
        >
          <Download className="h-4 w-4" />
          Export CSV
        </a>
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap gap-3">
          <div className="relative min-w-52 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name, email or phone"
              className="pl-9"
            />
          </div>
          <Button variant="secondary" onClick={() => setShowFilters((value) => !value)}>
            <SlidersHorizontal className="h-4 w-4" />
            Filters
          </Button>
          {hasFilters ? (
            <Button variant="ghost" onClick={resetFilters}>
              <X className="h-4 w-4" />
              Reset
            </Button>
          ) : null}
        </div>

        {showFilters ? (
          <div className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-3">
            <Field label="Ticket category" htmlFor="filter-category">
              <Select
                id="filter-category"
                value={categoryId}
                onChange={(event) => {
                  setCategoryId(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">All categories</option>
                {data.ticketCategories.map((ticket) => (
                  <option key={ticket.id} value={ticket.id}>
                    {ticket.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Registered from" htmlFor="filter-from">
              <Input
                id="filter-from"
                type="date"
                value={from}
                onChange={(event) => {
                  setFrom(event.target.value);
                  setPage(1);
                }}
              />
            </Field>
            <Field label="Registered until" htmlFor="filter-to">
              <Input
                id="filter-to"
                type="date"
                value={to}
                onChange={(event) => {
                  setTo(event.target.value);
                  setPage(1);
                }}
              />
            </Field>
          </div>
        ) : null}
      </Card>

      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      ) : !response || response.registrations.length === 0 ? (
        <EmptyState
          title={hasFilters ? "No matching participants" : "No registrations yet"}
          description={
            hasFilters
              ? "Try clearing the search or filters."
              : "Once people register, their details and answers will show up here."
          }
          action={
            hasFilters ? (
              <Button size="sm" variant="secondary" onClick={resetFilters}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-cream/60 text-xs uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Participant</th>
                  <th className="hidden px-4 py-3 font-medium md:table-cell">Ticket</th>
                  <th className="hidden px-4 py-3 font-medium sm:table-cell">Phone</th>
                  <th className="px-4 py-3 font-medium">Registered</th>
                </tr>
              </thead>
              <tbody>
                {response.registrations.map((registration) => (
                  <tr
                    key={registration.id}
                    onClick={() => setSelected(registration)}
                    className="cursor-pointer border-b border-line/70 last:border-0 hover:bg-cream/60"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium">{registration.name}</p>
                      <p className="text-xs text-muted">{registration.email}</p>
                    </td>
                    <td className="hidden px-4 py-3 md:table-cell">
                      {registration.ticketCategory.name}
                    </td>
                    <td className="hidden px-4 py-3 sm:table-cell">{registration.phone || "—"}</td>
                    <td className="px-4 py-3 text-xs text-muted">
                      {formatDateTime(registration.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-line px-4 py-3 text-sm">
            <span className="text-xs text-muted">
              Showing {(response.page - 1) * response.pageSize + 1}–
              {Math.min(response.page * response.pageSize, response.total)} of {response.total}
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={response.page <= 1}
                onClick={() => setPage((value) => value - 1)}
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={response.page * response.pageSize >= response.total}
                onClick={() => setPage((value) => value + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </Card>
      )}

      <Dialog
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name ?? "Participant"}
      >
        {selected ? (
          <div className="space-y-4 text-sm">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-xs text-muted">Email</p>
                <p className="break-all">{selected.email}</p>
              </div>
              <div>
                <p className="text-xs text-muted">Phone</p>
                <p>{selected.phone || "—"}</p>
              </div>
              <div>
                <p className="text-xs text-muted">Ticket</p>
                <p>{selected.ticketCategory.name}</p>
              </div>
              <div>
                <p className="text-xs text-muted">Registered</p>
                <p>{formatDateTime(selected.createdAt)}</p>
              </div>
              <div>
                <p className="text-xs text-muted">Pass ID</p>
                <p className="font-mono text-xs">{selected.code}</p>
              </div>
            </div>

            {answers(selected).length > 0 ? (
              <div className="rounded-md border border-line">
                <p className="border-b border-line bg-cream/60 px-3 py-2 text-xs font-medium uppercase tracking-wider text-muted">
                  Form answers
                </p>
                <dl className="divide-y divide-line">
                  {answers(selected).map((entry) => (
                    <div key={entry.label} className="flex justify-between gap-4 px-3 py-2">
                      <dt className="text-muted">{entry.label}</dt>
                      <dd className="text-right">{String(entry.value)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}
