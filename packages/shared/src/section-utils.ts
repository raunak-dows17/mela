import type { SectionType } from "./types";

/**
 * True when a section has enough content to be worth rendering on the public page.
 * Shared by the dashboard (setup checklist) and the API (publish checks).
 */
export function sectionHasContent(type: SectionType, content: unknown) {
  const value = (content ?? {}) as Record<string, unknown>;

  switch (type) {
    case "ABOUT":
      return typeof value.body === "string" && value.body.trim().length > 0;
    case "HIGHLIGHTS":
      return Array.isArray(value.items) && value.items.some((item) => String(item).trim());
    case "SCHEDULE":
      return (
        Array.isArray(value.items) &&
        value.items.some((item) => Boolean((item as { title?: string }).title?.trim()))
      );
    case "SPEAKERS":
    case "SPONSORS":
      return (
        Array.isArray(value.items) &&
        value.items.some((item) => Boolean((item as { name?: string }).name?.trim()))
      );
    case "VENUE":
      return Boolean(String(value.name ?? "").trim() || String(value.address ?? "").trim());
    case "FAQS":
      return (
        Array.isArray(value.items) &&
        value.items.some((item) => Boolean((item as { question?: string }).question?.trim()))
      );
    case "CONTACT":
      return Boolean(String(value.email ?? "").trim() || String(value.phone ?? "").trim());
    default:
      return false;
  }
}
