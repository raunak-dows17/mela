"use client";

import { Plus, Trash2 } from "lucide-react";
import type { SectionType } from "@mela/shared";
import { Button, Field, Input, Textarea } from "@/components/ui";

type Values = Record<string, string>;
type Item = Record<string, string>;

function StringList({
  items,
  onChange,
  placeholder,
}: {
  items: string[];
  onChange: (items: string[]) => void;
  placeholder: string;
}) {
  return (
    <div className="space-y-2">
      {items.map((item, index) => (
        <div key={index} className="flex gap-2">
          <Input
            value={item}
            placeholder={placeholder}
            onChange={(event) => {
              const next = [...items];
              next[index] = event.target.value;
              onChange(next);
            }}
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onChange(items.filter((_, i) => i !== index))}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ))}
      <Button type="button" variant="secondary" size="sm" onClick={() => onChange([...items, ""])}>
        <Plus className="h-4 w-4" />
        Add item
      </Button>
    </div>
  );
}

function Repeatable({
  items,
  template,
  fields,
  onChange,
  addLabel,
}: {
  items: Item[];
  template: Item;
  fields: { key: string; label: string; textarea?: boolean }[];
  onChange: (items: Item[]) => void;
  addLabel: string;
}) {
  const update = (index: number, key: string, value: string) => {
    onChange(items.map((item, i) => (i === index ? { ...item, [key]: value } : item)));
  };

  return (
    <div className="space-y-3">
      {items.map((item, index) => (
        <div key={index} className="space-y-2 rounded-md border border-line bg-cream/60 p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-muted">
              Item {index + 1}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onChange(items.filter((_, i) => i !== index))}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
          {fields.map((field) =>
            field.textarea ? (
              <Field key={field.key} label={field.label}>
                <Textarea
                  rows={2}
                  value={item[field.key] ?? ""}
                  onChange={(event) => update(index, field.key, event.target.value)}
                />
              </Field>
            ) : (
              <Field key={field.key} label={field.label}>
                <Input
                  value={item[field.key] ?? ""}
                  onChange={(event) => update(index, field.key, event.target.value)}
                />
              </Field>
            ),
          )}
        </div>
      ))}
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => onChange([...items, { ...template }])}
      >
        <Plus className="h-4 w-4" />
        {addLabel}
      </Button>
    </div>
  );
}

export function SectionEditor({
  type,
  content,
  onChange,
}: {
  type: SectionType;
  content: unknown;
  onChange: (content: unknown) => void;
}) {
  const value = content as Values & { items?: Item[] };
  const items = value.items ?? [];
  const patch = (next: Values) => onChange({ ...value, ...next });

  switch (type) {
    case "ABOUT":
      return (
        <Field label="About text" hint="Plain text. Line breaks are kept.">
          <Textarea
            rows={7}
            value={value.body ?? ""}
            onChange={(event) => patch({ body: event.target.value })}
            placeholder="Tell people what the event is about, who it is for and what to expect."
          />
        </Field>
      );

    case "HIGHLIGHTS":
      return (
        <StringList
          items={items.map((item) => String(item))}
          placeholder="Hands-on AI lab"
          onChange={(next) => onChange({ ...value, items: next })}
        />
      );

    case "SCHEDULE":
      return (
        <Repeatable
          items={items}
          template={{ time: "", title: "", speaker: "", description: "" }}
          fields={[
            { key: "time", label: "Time" },
            { key: "title", label: "Session title" },
            { key: "speaker", label: "Speaker (optional)" },
            { key: "description", label: "Description (optional)", textarea: true },
          ]}
          onChange={(next) => onChange({ ...value, items: next })}
          addLabel="Add session"
        />
      );

    case "SPEAKERS":
      return (
        <Repeatable
          items={items}
          template={{ name: "", role: "", bio: "", imageUrl: "" }}
          fields={[
            { key: "name", label: "Name" },
            { key: "role", label: "Role / company" },
            { key: "bio", label: "Short bio (optional)", textarea: true },
            { key: "imageUrl", label: "Photo URL (optional)" },
          ]}
          onChange={(next) => onChange({ ...value, items: next })}
          addLabel="Add speaker"
        />
      );

    case "SPONSORS":
      return (
        <Repeatable
          items={items}
          template={{ name: "", logoUrl: "", url: "" }}
          fields={[
            { key: "name", label: "Name" },
            { key: "logoUrl", label: "Logo URL (optional)" },
            { key: "url", label: "Website (optional)" },
          ]}
          onChange={(next) => onChange({ ...value, items: next })}
          addLabel="Add sponsor"
        />
      );

    case "VENUE":
      return (
        <div className="space-y-3">
          <Field label="Venue name">
            <Input
              value={value.name ?? ""}
              onChange={(event) => patch({ name: event.target.value })}
            />
          </Field>
          <Field label="Address">
            <Textarea
              rows={2}
              value={value.address ?? ""}
              onChange={(event) => patch({ address: event.target.value })}
            />
          </Field>
          <Field label="Map link (optional)">
            <Input
              value={value.mapUrl ?? ""}
              onChange={(event) => patch({ mapUrl: event.target.value })}
            />
          </Field>
          <Field label="Notes (optional)">
            <Textarea
              rows={2}
              value={value.notes ?? ""}
              onChange={(event) => patch({ notes: event.target.value })}
            />
          </Field>
        </div>
      );

    case "FAQS":
      return (
        <Repeatable
          items={items}
          template={{ question: "", answer: "" }}
          fields={[
            { key: "question", label: "Question" },
            { key: "answer", label: "Answer", textarea: true },
          ]}
          onChange={(next) => onChange({ ...value, items: next })}
          addLabel="Add FAQ"
        />
      );

    case "CONTACT":
      return (
        <div className="space-y-3">
          <Field label="Email">
            <Input
              type="email"
              value={value.email ?? ""}
              onChange={(event) => patch({ email: event.target.value })}
            />
          </Field>
          <Field label="Phone">
            <Input
              value={value.phone ?? ""}
              onChange={(event) => patch({ phone: event.target.value })}
            />
          </Field>
          <Field label="Note (optional)">
            <Textarea
              rows={2}
              value={value.note ?? ""}
              onChange={(event) => patch({ note: event.target.value })}
            />
          </Field>
        </div>
      );

    default:
      return null;
  }
}
