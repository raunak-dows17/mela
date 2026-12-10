import { z } from "zod";
import type { FieldType } from "./types";

export type FieldInput = {
  key: string;
  type: FieldType;
  isRequired: boolean;
  options?: string[] | null;
};

function baseSchema(field: FieldInput): z.ZodTypeAny {
  switch (field.type) {
    case "TEXT":
      return z.string().trim().max(200);
    case "TEXTAREA":
      return z.string().trim().max(2000);
    case "EMAIL":
      return z.string().trim().email("Enter a valid email");
    case "PHONE":
      return z
        .string()
        .trim()
        .regex(/^[0-9+\-\s()]{7,20}$/, "Enter a valid phone number");
    case "NUMBER":
      // An empty input must not be coerced to 0 by Number("").
      return z.preprocess(
        (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
        z.coerce.number({ message: "Enter a number" }),
      );
    case "DATE":
      return z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date");
    case "SELECT":
    case "RADIO": {
      const options = (field.options ?? []).filter(Boolean);
      if (options.length === 0) return z.string().max(200);
      return z.enum(options as [string, ...string[]], { message: "Choose one of the options" });
    }
    case "CHECKBOX": {
      const options = (field.options ?? []).filter(Boolean);
      if (options.length === 0) return z.array(z.string().max(200));
      return z
        .array(z.enum(options as [string, ...string[]]), { message: "Choose from the options" })
        .min(1, "Choose at least one option");
    }
  }
}

function emptyToUndefined(value: unknown) {
  if (value === "" || value === null) return undefined;
  // react-hook-form's valueAsNumber turns an empty number input into NaN.
  if (typeof value === "number" && Number.isNaN(value)) return undefined;
  if (Array.isArray(value) && value.length === 0) return undefined;
  return value;
}

/**
 * Builds the validation schema for an event's custom fields. Used by the public
 * form in the browser and again by the API before saving a registration.
 */
export function buildAnswersSchema(fields: FieldInput[]) {
  const shape: Record<string, z.ZodTypeAny> = {};

  for (const field of fields) {
    const schema = baseSchema(field);
    shape[field.key] = field.isRequired
      ? schema
      : z.preprocess(emptyToUndefined, schema.optional());
  }

  return z.object(shape);
}

export const toFieldKey = (label: string) =>
  label
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/^([0-9])/, "f_$1")
    .slice(0, 40) || "field";
