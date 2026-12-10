"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, type FieldPath, type UseFormRegister } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { buildAnswersSchema, type FieldType } from "@mela/shared";
import { api, ApiError } from "@/lib/api";
import { formatPublicDate } from "@/lib/format";
import type { FormFieldRecord, PublicEventResponse, TicketCategory } from "@/lib/types";
import { Button, Field, Input, Select } from "@/components/ui";

function makeSchema(fields: FormFieldRecord[]) {
  return z.object({
    ticketCategoryId: z.string().min(1, "Choose a ticket category"),
    name: z.string().trim().min(2, "Enter your full name").max(120),
    email: z.email("Enter a valid email"),
    phone: z
      .string()
      .trim()
      .regex(/^[0-9+\-\s()]{7,20}$/, "Enter a valid phone number")
      .optional()
      .or(z.literal("")),
    answers: buildAnswersSchema(
      fields.map((field) => ({
        key: field.key,
        type: field.type as FieldType,
        isRequired: field.isRequired,
        options: field.options,
      })),
    ),
  });
}

type RegistrationValues = z.infer<ReturnType<typeof makeSchema>>;

function DynamicField({
  field,
  register,
  error,
}: {
  field: FormFieldRecord;
  register: UseFormRegister<RegistrationValues>;
  error?: string;
}) {
  const name = `answers.${field.key}` as FieldPath<RegistrationValues>;
  const inputType =
    field.type === "EMAIL"
      ? "email"
      : field.type === "NUMBER"
        ? "number"
        : field.type === "DATE"
          ? "date"
          : field.type === "PHONE"
            ? "tel"
            : "text";

  if (field.type === "TEXTAREA") {
    return (
      <Field label={`${field.label}${field.isRequired ? " *" : ""}`} error={error}>
        <textarea
          {...register(name)}
          rows={3}
          placeholder={field.placeholder ?? ""}
          className="w-full rounded-md border border-line bg-paper px-3 py-2 text-sm focus:border-ink/50 focus:outline-none focus:ring-2 focus:ring-[var(--event-accent)]/20"
        />
      </Field>
    );
  }

  if (field.type === "SELECT") {
    return (
      <Field label={`${field.label}${field.isRequired ? " *" : ""}`} error={error}>
        <Select {...register(name)}>
          <option value="">Select an option</option>
          {(field.options ?? []).map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </Select>
      </Field>
    );
  }

  if (field.type === "RADIO") {
    return (
      <Field label={`${field.label}${field.isRequired ? " *" : ""}`} error={error}>
        <div className="space-y-2">
          {(field.options ?? []).map((option) => (
            <label key={option} className="flex items-center gap-2 text-sm">
              <input type="radio" value={option} {...register(name)} className="h-4 w-4" />
              {option}
            </label>
          ))}
        </div>
      </Field>
    );
  }

  if (field.type === "CHECKBOX") {
    return (
      <Field label={`${field.label}${field.isRequired ? " *" : ""}`} error={error}>
        <div className="space-y-2">
          {(field.options ?? []).map((option) => (
            <label key={option} className="flex items-center gap-2 text-sm">
              <input type="checkbox" value={option} {...register(name)} className="h-4 w-4" />
              {option}
            </label>
          ))}
        </div>
      </Field>
    );
  }

  return (
    <Field label={`${field.label}${field.isRequired ? " *" : ""}`} error={error}>
      <Input
        type={inputType}
        placeholder={field.placeholder ?? ""}
        {...register(name, field.type === "NUMBER" ? { valueAsNumber: true } : undefined)}
      />
    </Field>
  );
}

function stateMessage(data: PublicEventResponse) {
  switch (data.state) {
    case "NOT_STARTED":
      return data.event.regOpensAt
        ? `Registration opens on ${formatPublicDate(data.event.regOpensAt)}.`
        : "Registration has not opened yet.";
    case "CLOSED":
      return "Registrations are closed for this event.";
    case "SOLD_OUT":
      return "Every seat is taken. Registration is now closed.";
    case "CANCELLED":
      return "This event has been cancelled.";
    default:
      return "";
  }
}

export function RegistrationForm({
  data,
  preview = false,
}: {
  data: PublicEventResponse;
  preview?: boolean;
}) {
  const router = useRouter();
  const [formError, setFormError] = useState("");
  const schema = useMemo(() => makeSchema(data.formFields), [data.formFields]);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegistrationValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      ticketCategoryId: data.tickets.find((ticket) => ticket.remaining > 0)?.id ?? "",
      name: "",
      email: "",
      phone: "",
    },
  });

  const answerErrors = errors.answers as
    | Record<string, { message?: string } | undefined>
    | undefined;

  const onSubmit = async (values: RegistrationValues) => {
    setFormError("");
    try {
      const response = await api.post<{ code: string; slug: string }>(
        `/public/events/${data.event.slug}/register`,
        values,
      );
      router.push(`/event/${response.slug}/registered/${response.code}`);
    } catch (error) {
      if (error instanceof ApiError && error.fields) {
        const keys = new Set(data.formFields.map((field) => field.key));
        for (const [key, message] of Object.entries(error.fields)) {
          if (keys.has(key)) {
            setError(`answers.${key}` as FieldPath<RegistrationValues>, { message });
          } else if (["name", "email", "phone", "ticketCategoryId"].includes(key)) {
            setError(key as FieldPath<RegistrationValues>, { message });
          } else {
            setFormError(message);
          }
        }
      } else {
        setFormError(error instanceof ApiError ? error.message : "Could not complete registration");
      }
    }
  };

  if (data.state !== "OPEN" && !preview) {
    return (
      <div className="rounded-lg border border-line bg-paper p-6 text-center">
        <p className="text-sm text-muted">{stateMessage(data)}</p>
      </div>
    );
  }

  if (data.tickets.length === 0) {
    return (
      <div className="rounded-lg border border-line bg-paper p-6 text-center">
        <p className="text-sm text-muted">Registration is not open yet.</p>
      </div>
    );
  }

  return (
    <form
      onSubmit={preview ? (event) => event.preventDefault() : handleSubmit(onSubmit)}
      className="space-y-5 rounded-lg border border-line bg-paper p-5 sm:p-6"
      noValidate
    >
      {preview ? (
        <p className="rounded-md bg-cream px-3 py-2 text-xs text-muted">
          Preview mode — this form is disabled until the event is published.
        </p>
      ) : null}

      {data.state === "SOLD_OUT" || data.seatsRemaining === 0 ? (
        <p className="rounded-md bg-accent-soft px-3 py-2 text-sm text-danger">
          Every seat is taken.
        </p>
      ) : null}

      <div className="space-y-2">
        <p className="text-sm font-medium">Choose a pass</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {data.tickets.map((ticket: TicketCategory) => {
            const full = ticket.remaining === 0;
            return (
              <label
                key={ticket.id}
                className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 text-sm ${
                  full ? "cursor-not-allowed border-line opacity-60" : "border-line hover:border-ink/30"
                }`}
              >
                <input
                  type="radio"
                  value={ticket.id}
                  disabled={full || preview}
                  {...register("ticketCategoryId")}
                  className="mt-1 h-4 w-4"
                />
                <span className="min-w-0">
                  <span className="block font-medium">{ticket.name}</span>
                  <span className="block text-xs text-muted">
                    {ticket.description || "Free entry"} ·{" "}
                    {full ? "Sold out" : `${ticket.remaining} left`}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
        {errors.ticketCategoryId?.message ? (
          <p className="text-xs text-danger">{errors.ticketCategoryId.message}</p>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name *" error={errors.name?.message}>
          <Input placeholder="Your name" disabled={preview} {...register("name")} />
        </Field>
        <Field label="Email *" error={errors.email?.message}>
          <Input type="email" placeholder="you@example.com" disabled={preview} {...register("email")} />
        </Field>
      </div>

      <Field label="Phone" error={errors.phone?.message} hint="Optional, useful for event-day updates.">
        <Input type="tel" placeholder="98100 12345" disabled={preview} {...register("phone")} />
      </Field>

      {data.formFields.map((field) => (
        <DynamicField
          key={field.key}
          field={field}
          register={register}
          error={answerErrors?.[field.key]?.message}
        />
      ))}

      {formError ? (
        <p className="rounded-md bg-accent-soft px-3 py-2 text-sm text-danger">{formError}</p>
      ) : null}

      <Button
        type="submit"
        loading={isSubmitting}
        disabled={preview || data.seatsRemaining === 0}
        className="w-full bg-[var(--event-accent)] hover:opacity-90"
      >
        {preview ? "Preview only" : "Complete registration"}
      </Button>

      <p className="text-center text-xs text-muted">
        You will receive a confirmation email with your pass ID.
      </p>
    </form>
  );
}
