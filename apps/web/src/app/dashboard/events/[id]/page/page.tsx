"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import {
  SECTION_TYPES,
  TEMPLATES,
  defaultSectionContent,
  type SectionType,
  type Template,
} from "@mela/shared";
import { api, ApiError } from "@/lib/api";
import { sectionLabels } from "@/lib/sections";
import { useEvent } from "@/components/event-context";
import { SectionEditor } from "@/components/builders/section-editor";
import { Button, Card, Field, Input, Select, cn } from "@/components/ui";
import { useToast } from "@/components/toast";
import type { EventSection } from "@/lib/types";

const swatches = ["#E4572E", "#2F6F4E", "#1F3A5F", "#8A4FFF", "#B3341F", "#14161A"];

export default function PageBuilder() {
  const { data, refresh } = useEvent();
  const toast = useToast();
  const [sections, setSections] = useState<EventSection[]>(data.sections);
  const [selected, setSelected] = useState(0);
  const [template, setTemplate] = useState<Template>(data.event.template);
  const [accentColor, setAccentColor] = useState(data.event.accentColor);
  const [fontFamily, setFontFamily] = useState<"serif" | "sans">(data.event.fontFamily);
  const [newType, setNewType] = useState<SectionType | "">("");
  const [saving, setSaving] = useState(false);

  const availableTypes = SECTION_TYPES.filter(
    (type) => !sections.some((section) => section.type === type),
  );
  const current = sections[selected];

  const updateSection = (index: number, patch: Partial<EventSection>) => {
    setSections((list) => list.map((section, i) => (i === index ? { ...section, ...patch } : section)));
  };

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= sections.length) return;
    setSections((list) => {
      const copy = [...list];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
    setSelected(target);
  };

  const remove = (index: number) => {
    setSections((list) => list.filter((_, i) => i !== index));
    setSelected((value) => Math.max(0, Math.min(value, sections.length - 2)));
  };

  const add = () => {
    if (!newType) return;
    const section: EventSection = {
      id: `new-${newType}`,
      type: newType,
      position: sections.length,
      isVisible: true,
      content: defaultSectionContent[newType],
    };
    setSections((list) => [...list, section]);
    setSelected(sections.length);
    setNewType("");
  };

  const save = async () => {
    setSaving(true);
    try {
      await Promise.all([
        api.put(`/events/${data.event.id}/sections`, {
          sections: sections.map((section) => ({
            type: section.type,
            isVisible: section.isVisible,
            content: section.content,
          })),
        }),
        api.put(`/events/${data.event.id}/theme`, { template, accentColor, fontFamily }),
      ]);
      await refresh();
      toast.success("Landing page saved");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not save the page");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-medium">Landing page</h2>
          <p className="mt-1 text-sm text-muted">
            Add sections, edit the copy and choose the look. Preview before publishing.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/dashboard/events/${data.event.id}/preview`}
            target="_blank"
            className="inline-flex h-11 items-center gap-2 rounded-md border border-line bg-paper px-4 text-sm hover:border-ink/40"
          >
            <Eye className="h-4 w-4" />
            Preview
          </Link>
          <Button onClick={save} loading={saving}>
            <Save className="h-4 w-4" />
            Save page
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <div className="space-y-4">
          <Card className="p-4">
            <h3 className="mb-3 text-sm font-medium">Sections</h3>
            {sections.length === 0 ? (
              <p className="py-4 text-sm text-muted">No sections yet.</p>
            ) : (
              <ul className="space-y-2">
                {sections.map((section, index) => (
                  <li
                    key={`${section.type}-${index}`}
                    className={cn(
                      "flex items-center gap-1 rounded-md border px-2 py-1.5",
                      selected === index ? "border-ink/30 bg-cream" : "border-line",
                    )}
                  >
                    <button
                      className={cn(
                        "min-w-0 flex-1 truncate text-left text-sm",
                        !section.isVisible && "text-muted line-through",
                      )}
                      onClick={() => setSelected(index)}
                    >
                      {sectionLabels[section.type] ?? section.type}
                    </button>
                    <button
                      onClick={() => updateSection(index, { isVisible: !section.isVisible })}
                      className="rounded p-1 text-muted hover:bg-line/50"
                      aria-label={section.isVisible ? "Hide section" : "Show section"}
                    >
                      {section.isVisible ? (
                        <Eye className="h-3.5 w-3.5" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5" />
                      )}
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
                      disabled={index === sections.length - 1}
                      className="rounded p-1 text-muted hover:bg-line/50 disabled:opacity-30"
                      aria-label="Move down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => remove(index)}
                      className="rounded p-1 text-muted hover:bg-accent-soft hover:text-danger"
                      aria-label="Remove section"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {availableTypes.length > 0 ? (
              <div className="mt-4 flex gap-2">
                <Select value={newType} onChange={(event) => setNewType(event.target.value as SectionType)}>
                  <option value="">Add section...</option>
                  {availableTypes.map((type) => (
                    <option key={type} value={type}>
                      {sectionLabels[type]}
                    </option>
                  ))}
                </Select>
                <Button size="sm" variant="secondary" onClick={add} disabled={!newType}>
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            ) : null}
          </Card>

          <Card className="space-y-5 p-4">
            <div>
              <h3 className="mb-2 text-sm font-medium">Template</h3>
              <div className="grid grid-cols-2 gap-2">
                {TEMPLATES.map((option) => (
                  <button
                    key={option}
                    onClick={() => setTemplate(option)}
                    className={cn(
                      "rounded-md border p-2 text-left text-xs",
                      template === option ? "border-ink" : "border-line hover:border-ink/40",
                    )}
                  >
                    <span
                      className={cn(
                        "mb-2 block h-12 rounded",
                        option === "POSTER"
                          ? "bg-gradient-to-br from-ink to-ink/60"
                          : "bg-gradient-to-br from-line to-cream",
                      )}
                    />
                    {option === "POSTER" ? "Poster" : "Editorial"}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-sm font-medium">Accent colour</h3>
              <div className="flex flex-wrap items-center gap-2">
                {swatches.map((color) => (
                  <button
                    key={color}
                    onClick={() => setAccentColor(color)}
                    style={{ backgroundColor: color }}
                    className={cn(
                      "h-7 w-7 rounded-full border-2",
                      accentColor.toLowerCase() === color.toLowerCase()
                        ? "border-ink"
                        : "border-transparent",
                    )}
                    aria-label={`Use ${color}`}
                  />
                ))}
                <input
                  type="color"
                  value={accentColor}
                  onChange={(event) => setAccentColor(event.target.value)}
                  className="h-7 w-9 cursor-pointer rounded border border-line bg-paper"
                  aria-label="Custom accent colour"
                />
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-sm font-medium">Heading font</h3>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setFontFamily("serif")}
                  className={cn(
                    "hero-serif rounded-md border px-2 py-2 text-lg",
                    fontFamily === "serif" ? "border-ink" : "border-line",
                  )}
                >
                  Serif
                </button>
                <button
                  onClick={() => setFontFamily("sans")}
                  className={cn(
                    "rounded-md border px-2 py-2 text-sm font-semibold",
                    fontFamily === "sans" ? "border-ink" : "border-line",
                  )}
                >
                  Sans
                </button>
              </div>
            </div>
          </Card>
        </div>

        <Card className="p-5">
          {!current ? (
            <div className="flex min-h-64 items-center justify-center text-sm text-muted">
              Add a section to start writing.
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-medium">{sectionLabels[current.type]}</h3>
                <p className="text-xs text-muted">
                  {current.isVisible ? "Visible on the public page" : "Hidden — content is kept"}
                </p>
              </div>
              <SectionEditor
                type={current.type}
                content={current.content}
                onChange={(content) => updateSection(selected, { content })}
              />
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
