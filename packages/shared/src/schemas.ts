import { z } from "zod";
import {
  EVENT_STATUSES,
  FIELD_TYPES,
  FONT_FAMILIES,
  MODES,
  SECTION_TYPES,
  TEMPLATES,
} from "./types";

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^[0-9+\-\s()]{7,20}$/, "Enter a valid phone number");

const optionalUrl = z.url("Enter a valid URL").trim().optional().or(z.literal(""));

export const signupSchema = z.object({
  orgName: z.string().trim().min(2, "Organization name is too short").max(120),
  email: z.email("Enter a valid email").trim().toLowerCase(),
  phone: phoneSchema,
  password: z.string().min(8, "Password must be at least 8 characters").max(72),
  description: z.string().trim().max(600).optional().or(z.literal("")),
  logoUrl: optionalUrl,
});

export const loginSchema = z.object({
  email: z.email("Enter a valid email").trim().toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export const orgUpdateSchema = z.object({
  name: z.string().trim().min(2, "Name is too short").max(120).optional(),
  phone: phoneSchema.optional().or(z.literal("")),
  description: z.string().trim().max(600).optional().nullable(),
  logoUrl: z.url("Enter a valid URL").trim().optional().nullable().or(z.literal("")),
});

const eventBase = z.object({
  name: z.string().trim().min(3, "Event name is too short").max(120),
  description: z.string().trim().min(20, "Add at least a short description").max(5000),
  category: z.string().trim().min(2, "Category is required").max(60),
  startsAt: z.coerce.date({ message: "Start date is required" }),
  endsAt: z.coerce.date({ message: "End date is required" }),
  mode: z.enum(MODES, { message: "Choose a mode" }),
  venue: z.string().trim().max(200).optional().or(z.literal("")),
  onlineUrl: optionalUrl,
  organizerName: z.string().trim().min(2, "Organizer name is required").max(120),
  contactEmail: z.email("Enter a valid contact email").trim(),
  contactPhone: phoneSchema,
  bannerUrl: optionalUrl,
  logoUrl: optionalUrl,
});

const endAfterStart = (data: { startsAt?: Date; endsAt?: Date }) =>
  !data.startsAt || !data.endsAt || data.endsAt > data.startsAt;

export const eventCreateSchema = eventBase.refine(endAfterStart, {
  message: "End time must be after start time",
  path: ["endsAt"],
});

export const eventUpdateSchema = eventBase
  .partial()
  .refine(endAfterStart, { message: "End time must be after start time", path: ["endsAt"] });

export const sectionsPayloadSchema = z.object({
  sections: z
    .array(
      z.object({
        type: z.enum(SECTION_TYPES),
        isVisible: z.boolean(),
        content: z.unknown(),
      }),
    )
    .max(12),
});

export const formFieldsPayloadSchema = z
  .object({
    fields: z
      .array(
        z.object({
          key: z
            .string()
            .trim()
            .regex(/^[a-z][a-z0-9_]{0,39}$/, "Use lowercase letters, numbers and underscores"),
          label: z.string().trim().min(1, "Label is required").max(80),
          type: z.enum(FIELD_TYPES),
          isRequired: z.boolean(),
          placeholder: z.string().trim().max(120).optional().or(z.literal("")),
          options: z.array(z.string().trim().min(1, "Option cannot be empty")).max(25).optional(),
        }),
      )
      .max(25),
  })
  .superRefine(({ fields }, ctx) => {
    const seen = new Set<string>();
    fields.forEach((field, index) => {
      if (seen.has(field.key)) {
        ctx.addIssue({
          code: "custom",
          message: "Field keys must be unique",
          path: ["fields", index, "key"],
        });
      }
      seen.add(field.key);

      if (["SELECT", "RADIO", "CHECKBOX"].includes(field.type) && !field.options?.length) {
        ctx.addIssue({
          code: "custom",
          message: "Add at least one option",
          path: ["fields", index, "options"],
        });
      }
    });
  });

export const themeSchema = z.object({
  template: z.enum(TEMPLATES),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour like #E4572E"),
  fontFamily: z.enum(FONT_FAMILIES),
});

export const ticketSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  description: z.string().trim().max(300).optional().or(z.literal("")),
  capacity: z.coerce
    .number()
    .int("Capacity must be a whole number")
    .min(1, "Capacity must be at least 1")
    .max(100000),
});

export const eventLimitsSchema = z.object({
  maxRegistrations: z.coerce.number().int().min(1).max(100000).optional().nullable(),
  regOpensAt: z.coerce.date().optional().nullable(),
  regClosesAt: z.coerce.date().optional().nullable(),
});

export const registrationCoreSchema = z.object({
  ticketCategoryId: z.string().min(1, "Choose a ticket category"),
  name: z.string().trim().min(2, "Enter your full name").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  phone: phoneSchema.optional().or(z.literal("")),
});

export const registrationQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  categoryId: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const statusFilterSchema = z.object({
  status: z.enum(EVENT_STATUSES).optional(),
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type EventCreateInput = z.infer<typeof eventCreateSchema>;
export type EventUpdateInput = z.infer<typeof eventUpdateSchema>;
export type ThemeInput = z.infer<typeof themeSchema>;
export type TicketInput = z.infer<typeof ticketSchema>;
