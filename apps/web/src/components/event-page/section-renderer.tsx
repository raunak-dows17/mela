import type { SectionContent } from "@mela/shared";
import { ExternalLink, Mail, MapPin, Phone } from "lucide-react";
import type { EventSection } from "@/lib/types";
import { hasSectionContent, sectionLabels } from "@/lib/sections";

function Shell({
  id,
  eyebrow,
  title,
  children,
  className = "",
}: {
  id: string;
  eyebrow: string;
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={`scroll-mt-16 border-t border-line/70 py-14 sm:py-16 ${className}`}>
      <div className="mx-auto w-full max-w-5xl px-5">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-[var(--event-accent)]">
          {eyebrow}
        </p>
        <h2 className="hero-serif mt-2 text-3xl sm:text-4xl">{title}</h2>
        <div className="mt-7">{children}</div>
      </div>
    </section>
  );
}

export function SectionRenderer({ section }: { section: EventSection }) {
  if (!hasSectionContent(section)) return null;

  const id = section.type.toLowerCase();
  const label = sectionLabels[section.type] ?? section.type;

  switch (section.type) {
    case "ABOUT": {
      const content = section.content as SectionContent<"ABOUT">;
      return (
        <Shell id={id} eyebrow="The event" title={label}>
          <p className="field-prose max-w-3xl text-[15px] text-ink/80">{content.body}</p>
        </Shell>
      );
    }

    case "HIGHLIGHTS": {
      const content = section.content as SectionContent<"HIGHLIGHTS">;
      return (
        <Shell id={id} eyebrow="What you get" title={label}>
          <ul className="grid gap-4 sm:grid-cols-2">
            {content.items
              .filter((item) => item.trim())
              .map((item, index) => (
                <li
                  key={`${item}-${index}`}
                  className="flex items-start gap-3 rounded-lg border border-line bg-paper p-4"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--event-accent)] text-xs font-semibold text-white">
                    {index + 1}
                  </span>
                  <span className="text-sm leading-relaxed">{item}</span>
                </li>
              ))}
          </ul>
        </Shell>
      );
    }

    case "SCHEDULE": {
      const content = section.content as SectionContent<"SCHEDULE">;
      const items = content.items.filter((item) => item.title.trim());
      return (
        <Shell id={id} eyebrow="Plan your day" title={label}>
          <ol className="space-y-3">
            {items.map((item, index) => (
              <li
                key={`${item.title}-${index}`}
                className="grid gap-2 rounded-lg border border-line bg-paper p-4 sm:grid-cols-[110px_1fr]"
              >
                <span className="text-sm font-medium text-[var(--event-accent)]">{item.time}</span>
                <div>
                  <p className="font-medium">{item.title}</p>
                  {item.speaker ? <p className="text-sm text-muted">{item.speaker}</p> : null}
                  {item.description ? (
                    <p className="mt-1 text-sm text-ink/70">{item.description}</p>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        </Shell>
      );
    }

    case "SPEAKERS": {
      const content = section.content as SectionContent<"SPEAKERS">;
      const items = content.items.filter((item) => item.name.trim());
      return (
        <Shell id={id} eyebrow="On stage" title={label}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item, index) => (
              <div
                key={`${item.name}-${index}`}
                className="rounded-lg border border-line bg-paper p-5"
              >
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="mb-3 h-16 w-16 rounded-full object-cover"
                  />
                ) : (
                  <span className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--event-accent)]/10 text-lg font-medium text-[var(--event-accent)]">
                    {item.name
                      .split(" ")
                      .slice(0, 2)
                      .map((part) => part[0])
                      .join("")}
                  </span>
                )}
                <p className="font-medium">{item.name}</p>
                <p className="text-sm text-muted">{item.role}</p>
                {item.bio ? <p className="mt-2 text-sm text-ink/70">{item.bio}</p> : null}
              </div>
            ))}
          </div>
        </Shell>
      );
    }

    case "SPONSORS": {
      const content = section.content as SectionContent<"SPONSORS">;
      const items = content.items.filter((item) => item.name.trim());
      return (
        <Shell id={id} eyebrow="Supported by" title={label}>
          <div className="flex flex-wrap items-center gap-3">
            {items.map((item, index) => {
              const body = item.logoUrl ? (
                <img src={item.logoUrl} alt={item.name} className="h-9 object-contain" />
              ) : (
                <span className="text-sm font-medium">{item.name}</span>
              );

              return item.url ? (
                <a
                  key={`${item.name}-${index}`}
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-md border border-line bg-paper px-4 py-3 hover:border-ink/30"
                >
                  {body}
                </a>
              ) : (
                <span
                  key={`${item.name}-${index}`}
                  className="rounded-md border border-line bg-paper px-4 py-3"
                >
                  {body}
                </span>
              );
            })}
          </div>
        </Shell>
      );
    }

    case "VENUE": {
      const content = section.content as SectionContent<"VENUE">;
      return (
        <Shell id={id} eyebrow="Find us" title={label}>
          <div className="rounded-lg border border-line bg-paper p-5">
            <p className="flex items-start gap-2 font-medium">
              <MapPin className="mt-0.5 h-4 w-4 text-[var(--event-accent)]" />
              {content.name}
            </p>
            <p className="mt-2 whitespace-pre-line pl-6 text-sm text-ink/70">{content.address}</p>
            {content.notes ? (
              <p className="mt-2 pl-6 text-sm text-muted">{content.notes}</p>
            ) : null}
            {content.mapUrl ? (
              <a
                href={content.mapUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex items-center gap-1 pl-6 text-sm font-medium text-[var(--event-accent)] hover:underline"
              >
                Open in maps
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : null}
          </div>
        </Shell>
      );
    }

    case "FAQS": {
      const content = section.content as SectionContent<"FAQS">;
      const items = content.items.filter((item) => item.question.trim());
      return (
        <Shell id={id} eyebrow="Good to know" title={label}>
          <div className="divide-y divide-line rounded-lg border border-line bg-paper">
            {items.map((item, index) => (
              <details key={`${item.question}-${index}`} className="group p-4">
                <summary className="cursor-pointer list-none text-sm font-medium marker:hidden">
                  <span className="flex items-center justify-between gap-3">
                    {item.question}
                    <span className="text-[var(--event-accent)] group-open:rotate-45">+</span>
                  </span>
                </summary>
                <p className="mt-2 whitespace-pre-line text-sm text-ink/70">{item.answer}</p>
              </details>
            ))}
          </div>
        </Shell>
      );
    }

    case "CONTACT": {
      const content = section.content as SectionContent<"CONTACT">;
      return (
        <Shell id={id} eyebrow="Questions?" title={label}>
          <div className="grid gap-3 sm:grid-cols-2">
            <a
              href={`mailto:${content.email}`}
              className="flex items-center gap-3 rounded-lg border border-line bg-paper p-4 text-sm hover:border-ink/30"
            >
              <Mail className="h-4 w-4 text-[var(--event-accent)]" />
              {content.email}
            </a>
            <a
              href={`tel:${content.phone.replace(/\s/g, "")}`}
              className="flex items-center gap-3 rounded-lg border border-line bg-paper p-4 text-sm hover:border-ink/30"
            >
              <Phone className="h-4 w-4 text-[var(--event-accent)]" />
              {content.phone}
            </a>
          </div>
          {content.note ? <p className="mt-3 text-sm text-muted">{content.note}</p> : null}
        </Shell>
      );
    }

    default:
      return null;
  }
}
