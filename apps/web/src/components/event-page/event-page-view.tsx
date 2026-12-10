"use client";

import type { CSSProperties } from "react";
import { ArrowRight, CalendarDays, Clock, MapPin, Users, Video } from "lucide-react";
import { formatPublicRange, initials } from "@/lib/format";
import type { PublicEventResponse } from "@/lib/types";
import { hasSectionContent } from "@/lib/sections";
import { SectionRenderer } from "@/components/event-page/section-renderer";
import { RegistrationForm } from "@/components/event-page/registration-form";

const shortLabels: Record<string, string> = {
  ABOUT: "About",
  HIGHLIGHTS: "Highlights",
  SCHEDULE: "Schedule",
  SPEAKERS: "Speakers",
  SPONSORS: "Sponsors",
  VENUE: "Venue",
  FAQS: "FAQs",
  CONTACT: "Contact",
};

export function EventPageView({
  data,
  preview = false,
}: {
  data: PublicEventResponse;
  preview?: boolean;
}) {
  const { event } = data;
  const headingFont = event.fontFamily === "serif" ? "hero-serif" : "font-sans tracking-tight";
  const visibleSections = data.sections.filter(
    (section) => section.isVisible && hasSectionContent(section),
  );
  const isPoster = event.template === "POSTER";
  const meta = (
    <>
      <span className="inline-flex items-center gap-1.5">
        <CalendarDays className="h-4 w-4" />
        {formatPublicRange(event.startsAt, event.endsAt)}
      </span>
      <span className="inline-flex items-center gap-1.5">
        {event.mode === "ONLINE" ? (
          <Video className="h-4 w-4" />
        ) : (
          <MapPin className="h-4 w-4" />
        )}
        {event.mode === "ONLINE" ? "Online" : event.venue ?? "Venue to be announced"}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Users className="h-4 w-4" />
        {data.state === "SOLD_OUT" ? "Sold out" : `${data.seatsRemaining} seats left`}
      </span>
    </>
  );

  return (
    <div
      style={{ "--event-accent": event.accentColor } as CSSProperties}
      className="min-h-screen bg-cream"
    >
      {preview ? (
        <div className="bg-ink px-4 py-2 text-center text-xs font-medium text-cream">
          Preview mode — this is how the page will look once published
        </div>
      ) : null}

      {isPoster ? (
        <header className="relative isolate overflow-hidden bg-ink text-cream">
          {event.bannerUrl ? (
            <>
              <img
                src={event.bannerUrl}
                alt=""
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/70 to-ink/30" />
            </>
          ) : null}

          <div className="relative mx-auto w-full max-w-6xl px-5 pb-16 pt-16 sm:pb-20 sm:pt-24">
            <p className="text-xs uppercase tracking-[0.25em] text-cream/70">{event.category}</p>
            <h1 className={`${headingFont} mt-3 max-w-3xl text-5xl leading-[1.03] sm:text-7xl`}>
              {event.name}
            </h1>
            <p className="mt-5 max-w-xl text-sm leading-relaxed text-cream/80 sm:text-base">
              {event.description}
            </p>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-cream/80">{meta}</div>
            {data.state === "OPEN" ? (
              <a
                href="#register"
                className="mt-8 inline-flex h-11 items-center gap-2 rounded-md bg-[var(--event-accent)] px-5 text-sm font-medium text-white hover:opacity-90"
              >
                Register now
                <ArrowRight className="h-4 w-4" />
              </a>
            ) : null}
          </div>
        </header>
      ) : (
        <header className="mx-auto w-full max-w-4xl px-5 pb-10 pt-14 text-center sm:pt-20">
          <p className="text-xs uppercase tracking-[0.25em] text-[var(--event-accent)]">
            {event.category}
          </p>
          <h1 className={`${headingFont} mx-auto mt-3 max-w-3xl text-5xl leading-[1.05] sm:text-6xl`}>
            {event.name}
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
            {event.description}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted">
            {meta}
          </div>
          {data.state === "OPEN" ? (
            <a
              href="#register"
              className="mt-7 inline-flex h-11 items-center gap-2 rounded-md bg-[var(--event-accent)] px-5 text-sm font-medium text-white hover:opacity-90"
            >
              Register now
              <ArrowRight className="h-4 w-4" />
            </a>
          ) : null}
          {event.bannerUrl ? (
            <img
              src={event.bannerUrl}
              alt=""
              className="mx-auto mt-10 h-64 w-full rounded-xl border border-line object-cover sm:h-80"
            />
          ) : null}
        </header>
      )}

      {visibleSections.length > 0 ? (
        <nav className="sticky top-0 z-20 border-y border-line bg-cream/95 backdrop-blur">
          <div className="mx-auto flex w-full max-w-5xl items-center gap-1 overflow-x-auto px-5 py-2 text-sm">
            {visibleSections.map((section) => (
              <a
                key={section.id}
                href={`#${section.type.toLowerCase()}`}
                className="whitespace-nowrap rounded-md px-2.5 py-1.5 text-muted hover:bg-line/40 hover:text-ink"
              >
                {shortLabels[section.type] ?? section.type}
              </a>
            ))}
            {data.state === "OPEN" ? (
              <a
                href="#register"
                className="ml-auto hidden whitespace-nowrap rounded-md bg-ink px-3 py-1.5 text-cream hover:bg-ink/90 sm:inline-flex"
              >
                Register
              </a>
            ) : null}
          </div>
        </nav>
      ) : null}

      <div>
        {visibleSections.map((section) => (
          <SectionRenderer key={section.id} section={section} />
        ))}
      </div>

      <section id="register" className="scroll-mt-16 border-t border-line py-14 sm:py-16">
        <div className="mx-auto w-full max-w-5xl px-5">
          <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr]">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-[var(--event-accent)]">
                Registration
              </p>
              <h2 className={`${headingFont} mt-2 text-3xl sm:text-4xl`}>Save your seat</h2>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">
                Registrations are free. Pick a ticket category, fill in your details and you are
                in.
              </p>

              <dl className="mt-6 space-y-3 text-sm">
                <div className="flex items-center gap-3">
                  <CalendarDays className="h-4 w-4 text-[var(--event-accent)]" />
                  <div>
                    <dt className="text-xs text-muted">Date</dt>
                    <dd>{formatPublicRange(event.startsAt, event.endsAt)}</dd>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Clock className="h-4 w-4 text-[var(--event-accent)]" />
                  <div>
                    <dt className="text-xs text-muted">Organiser</dt>
                    <dd>{event.organizerName}</dd>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <MapPin className="h-4 w-4 text-[var(--event-accent)]" />
                  <div>
                    <dt className="text-xs text-muted">Where</dt>
                    <dd>{event.mode === "ONLINE" ? "Online" : event.venue ?? "Venue TBA"}</dd>
                  </div>
                </div>
              </dl>
            </div>

            <RegistrationForm data={data} preview={preview} />
          </div>
        </div>
      </section>

      <footer className="border-t border-line bg-paper">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-5 py-8 text-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            {data.organization.logoUrl ? (
              <img
                src={data.organization.logoUrl}
                alt=""
                className="h-9 w-9 rounded-full object-cover"
              />
            ) : (
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-line text-xs">
                {initials(data.organization.name)}
              </span>
            )}
            <div>
              <p className="font-medium">{data.organization.name}</p>
              <p className="text-xs text-muted">{event.contactEmail}</p>
            </div>
          </div>
          <p className="text-xs text-muted">Made with Mela</p>
        </div>
      </footer>
    </div>
  );
}
