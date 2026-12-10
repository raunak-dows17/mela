"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CheckCircle2, Printer } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatPublicDateTime } from "@/lib/format";
import { Button, Card, Spinner } from "@/components/ui";

type Confirmation = {
  registration: {
    code: string;
    name: string;
    email: string;
    status: string;
    createdAt: string;
  };
  event: {
    id: string;
    name: string;
    slug: string;
    startsAt: string;
    endsAt: string;
    venue: string | null;
    mode: "ONLINE" | "OFFLINE";
    onlineUrl: string | null;
    organizerName: string;
  };
  ticketCategory: { name: string };
};

export default function ConfirmationPage() {
  const { code } = useParams<{ slug: string; code: string }>();
  const [data, setData] = useState<Confirmation | null>(null);
  const [qr, setQr] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get<Confirmation>(`/public/registrations/${code}`)
      .then((response) => setData(response))
      .catch((requestError) =>
        setError(
          requestError instanceof ApiError ? requestError.message : "Could not load this pass",
        ),
      );
  }, [code]);

  useEffect(() => {
    if (!data) return;
    let cancelled = false;
    import("qrcode")
      .then((module) => module.default.toDataURL(data.registration.code, { margin: 1, width: 240 }))
      .then((url) => {
        if (!cancelled) setQr(url);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [data]);

  if (error) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-5 text-center">
        <h1 className="hero-serif text-3xl">Pass not found</h1>
        <p className="mt-2 text-sm text-muted">{error}</p>
        <Link href="/" className="mt-6 text-sm underline underline-offset-4">
          Back to Mela
        </Link>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <Spinner className="h-6 w-6" />
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-5 py-12">
      <div className="mb-6 flex items-center gap-2 text-sm font-medium">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-cream">
          m
        </span>
        Mela
      </div>

      <Card className="overflow-hidden print:border-0 print:shadow-none">
        <div className="bg-success/10 px-6 py-5 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-success" />
          <h1 className="hero-serif mt-2 text-2xl">You&apos;re registered</h1>
          <p className="mt-1 text-sm text-muted">
            We&apos;ll email a copy to {data.registration.email}. This page is all you need at the
            door, so save or print it now.
          </p>
        </div>

        <div className="space-y-4 p-6">
          <div>
            <p className="text-xs uppercase tracking-wider text-muted">Event</p>
            <p className="mt-1 text-lg font-medium">{data.event.name}</p>
            <p className="text-sm text-muted">
              {formatPublicDateTime(data.event.startsAt)}
              {data.event.mode === "ONLINE"
                ? " · Online"
                : data.event.venue
                  ? ` · ${data.event.venue}`
                  : ""}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs uppercase tracking-wider text-muted">Name</p>
              <p className="mt-1">{data.registration.name}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-muted">Ticket</p>
              <p className="mt-1">{data.ticketCategory.name}</p>
            </div>
          </div>

          <div className="rounded-md border border-dashed border-line bg-cream px-4 py-3">
            <p className="text-xs uppercase tracking-wider text-muted">Pass ID</p>
            <p className="mt-1 font-mono text-lg tracking-widest">{data.registration.code}</p>
          </div>

          {qr ? (
            <div className="flex justify-center">
              <img src={qr} alt="Pass QR code" className="h-40 w-40" />
            </div>
          ) : null}

          <div className="flex gap-2 print:hidden">
            <Link href={`/event/${data.event.slug}`} className="flex-1">
              <Button variant="secondary" className="w-full">
                Event page
              </Button>
            </Link>
            <Button variant="secondary" className="flex-1" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print pass
            </Button>
          </div>
        </div>
      </Card>

      <p className="mt-4 text-center text-xs text-muted">
        Keep this pass handy. You will need the pass ID at the venue.
      </p>
    </main>
  );
}
