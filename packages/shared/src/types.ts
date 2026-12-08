export const SECTION_TYPES = [
  "ABOUT",
  "HIGHLIGHTS",
  "SCHEDULE",
  "SPEAKERS",
  "SPONSORS",
  "VENUE",
  "FAQS",
  "CONTACT",
] as const;

export type SectionType = (typeof SECTION_TYPES)[number];

export const FIELD_TYPES = [
  "TEXT",
  "TEXTAREA",
  "EMAIL",
  "PHONE",
  "NUMBER",
  "SELECT",
  "RADIO",
  "CHECKBOX",
  "DATE",
] as const;

export type FieldType = (typeof FIELD_TYPES)[number];

export const OPTION_FIELD_TYPES: FieldType[] = ["SELECT", "RADIO", "CHECKBOX"];

export const TEMPLATES = ["EDITORIAL", "POSTER"] as const;
export type Template = (typeof TEMPLATES)[number];

export const FONT_FAMILIES = ["serif", "sans"] as const;
export type FontFamily = (typeof FONT_FAMILIES)[number];

export const MODES = ["OFFLINE", "ONLINE"] as const;
export type EventMode = (typeof MODES)[number];

export const EVENT_STATUSES = ["DRAFT", "PUBLISHED", "UNPUBLISHED", "CANCELLED"] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export type RegistrationState = "OPEN" | "NOT_STARTED" | "CLOSED" | "SOLD_OUT" | "CANCELLED";
