"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Eye, GripVertical, Plus, Trash2 } from "lucide-react";
import { FIELD_TYPES, OPTION_FIELD_TYPES, toFieldKey, type FieldType } from "@mela/shared";
import { api, ApiError } from "@/lib/api";
import { useEvent } from "@/components/event-context";
import { Button, Card, Field, Input, Select } from "@/components/ui";
import { useToast } from "@/components/toast";

type DraftField = {
  id?: string;
  key: string;
  label: string;
  type: FieldType;
  isRequired: boolean;
  placeholder: string;
  options: string[];
};

const typeLabels: Record<FieldType, string> = {
  TEXT: "Short text",
  TEXTAREA: "Long text",
  EMAIL: "Email",
  PHONE: "Phone",
  NUMBER: "Number",
  SELECT: "Dropdown",
  RADIO: "Radio buttons",
  CHECKBOX: "Checkboxes",
  DATE: "Date",
};

const toDraft = (field: {
  id: string;
  key: string;
  label: string;
  type: FieldType;
  isRequired: boolean;
  placeholder: string | null;
  options: unknown;
}): DraftField => ({
  id: field.id,
  key: field.key,
  label: field.label,
  type: field.type,
  isRequired: field.isRequired,
  placeholder: field.placeholder ?? "",
  options: Array.isArray(field.options) ? (field.options as string[]) : [],
});

export default function FormBuilderPage() {
  const { data, refresh } = useEvent();
  const toast = useToast();
  const [fields, setFields] = useState<DraftField[]>(() => data.formFields.map(toDraft));
  const [selected, setSelected] = useState(0);
  const [saving, setSaving] = useState(false);

  const current = fields[selected];

  const update = (index: number, patch: Partial<DraftField>) => {
    setFields((list) => list.map((field, i) => (i === index ? { ...field, ...patch } : field)));
  };

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= fields.length) return;
    setFields((list) => {
      const copy = [...list];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
    setSelected(target);
  };

  const addField = () => {
    const draft: DraftField = {
      key: `field_${fields.length + 1}`,
      label: "New field",
      type: "TEXT",
      isRequired: false,
      placeholder: "",
      options: [],
    };
    setFields((list) => [...list, draft]);
    setSelected(fields.length);
  };

  const removeField = (index: number) => {
    setFields((list) => list.filter((_, i) => i !== index));
    setSelected((value) => Math.max(0, Math.min(value, fields.length - 2)));
  };

  const save = async () => {
    setSaving(true);
    try {
      await api.put(`/events/${data.event.id}/form-fields`, {
        fields: fields.map((field) => ({
          key: field.key,
          label: field.label,
          type: field.type,
          isRequired: field.isRequired,
          placeholder: field.placeholder || undefined,
          options: OPTION_FIELD_TYPES.includes(field.type) ? field.options : undefined,
        })),
      });
      await refresh();
      toast.success("Registration form saved");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not save the form");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-medium">Registration form</h2>
          <p className="mt-1 text-sm text-muted">
            Name, email and phone are always collected. Add anything else you need.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/dashboard/events/${data.event.id}/preview`}
            target="_blank"
            className="inline-flex h-11 items-center gap-2 rounded-md border border-line bg-paper px-4 text-sm hover:border-ink/40"
          >
            <Eye className="h-4 w-4" />
            Preview form
          </Link>
          <Button onClick={save} loading={saving}>
            Save form
          </Button>
        </div>
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="text-xs font-medium uppercase tracking-wider text-muted">Always on</span>
          {["Full name", "Email", "Phone (optional)"].map((label) => (
            <span key={label} className="rounded-full bg-cream px-3 py-1 text-xs text-muted">
              {label}
            </span>
          ))}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-medium">Custom fields</h3>
            <Button size="sm" variant="secondary" onClick={addField}>
              <Plus className="h-4 w-4" />
              Add field
            </Button>
          </div>

          {fields.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">
              No custom fields yet. Add one to ask for college, year, dietary preference and so on.
            </p>
          ) : (
            <ul className="space-y-2">
              {fields.map((field, index) => (
                <li
                  key={`${field.key}-${index}`}
                  className={`flex items-center gap-2 rounded-md border px-3 py-2 ${
                    selected === index ? "border-ink/30 bg-cream" : "border-line"
                  }`}
                >
                  <GripVertical className="h-4 w-4 text-muted/50" />
                  <button
                    className="min-w-0 flex-1 text-left"
                    onClick={() => setSelected(index)}
                  >
                    <p className="truncate text-sm font-medium">{field.label || "Untitled field"}</p>
                    <p className="text-xs text-muted">
                      {typeLabels[field.type]}
                      {field.isRequired ? " · required" : ""}
                    </p>
                  </button>
                  <button
                    onClick={() => move(index, -1)}
                    disabled={index === 0}
                    className="rounded p-1 text-muted hover:bg-line/50 disabled:opacity-30"
                    aria-label="Move up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => move(index, 1)}
                    disabled={index === fields.length - 1}
                    className="rounded p-1 text-muted hover:bg-line/50 disabled:opacity-30"
                    aria-label="Move down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => removeField(index)}
                    className="rounded p-1 text-muted hover:bg-accent-soft hover:text-danger"
                    aria-label="Remove field"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          {!current ? (
            <div className="flex h-full min-h-48 items-center justify-center text-sm text-muted">
              Select a field to edit it.
            </div>
          ) : (
            <div className="space-y-4">
              <h3 className="text-sm font-medium">Field settings</h3>

              <Field label="Label" htmlFor="field-label">
                <Input
                  id="field-label"
                  value={current.label}
                  onChange={(event) => {
                    const label = event.target.value;
                    update(selected, {
                      label,
                      ...(current.id ? {} : { key: toFieldKey(label) }),
                    });
                  }}
                />
              </Field>

              <Field
                label="Field key"
                htmlFor="field-key"
                hint={
                  current.id
                    ? "Answers are stored against this key, so it cannot be changed."
                    : "Used in CSV exports. Lowercase letters, numbers and underscores."
                }
              >
                <Input
                  id="field-key"
                  value={current.key}
                  disabled={Boolean(current.id)}
                  onChange={(event) => update(selected, { key: event.target.value })}
                />
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Type" htmlFor="field-type">
                  <Select
                    id="field-type"
                    value={current.type}
                    onChange={(event) =>
                      update(selected, { type: event.target.value as FieldType })
                    }
                  >
                    {FIELD_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {typeLabels[type]}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Placeholder" htmlFor="field-placeholder">
                  <Input
                    id="field-placeholder"
                    value={current.placeholder}
                    onChange={(event) => update(selected, { placeholder: event.target.value })}
                  />
                </Field>
              </div>

              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={current.isRequired}
                  onChange={(event) => update(selected, { isRequired: event.target.checked })}
                  className="h-4 w-4 rounded border-line"
                />
                Required field
              </label>

              {OPTION_FIELD_TYPES.includes(current.type) ? (
                <div className="space-y-2">
                  <p className="text-sm font-medium">Options</p>
                  {current.options.map((option, optionIndex) => (
                    <div key={optionIndex} className="flex gap-2">
                      <Input
                        value={option}
                        onChange={(event) => {
                          const options = [...current.options];
                          options[optionIndex] = event.target.value;
                          update(selected, { options });
                        }}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          update(selected, {
                            options: current.options.filter((_, i) => i !== optionIndex),
                          })
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => update(selected, { options: [...current.options, ""] })}
                  >
                    <Plus className="h-4 w-4" />
                    Add option
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
