"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { api, ApiError } from "@/lib/api";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { ImageUpload } from "@/components/image-upload";
import { useToast } from "@/components/toast";
import { toDateInput } from "@/lib/format";
import type { EventRecord } from "@/lib/types";

const eventFormSchema = z
  .object({
    name: z.string().trim().min(3, "Give the event a name").max(120),
    category: z.string().trim().min(2, "Add a category").max(60),
    description: z.string().trim().min(20, "Write at least a short description").max(5000),
    startsAt: z.string().min(1, "Start date and time are required"),
    endsAt: z.string().min(1, "End date and time are required"),
    mode: z.enum(["OFFLINE", "ONLINE"]),
    venue: z.string().trim().max(200).optional(),
    onlineUrl: z.url("Enter a valid link").optional().or(z.literal("")),
    organizerName: z.string().trim().min(2, "Organizer name is required").max(120),
    contactEmail: z.email("Enter a valid contact email"),
    contactPhone: z
      .string()
      .trim()
      .regex(/^[0-9+\-\s()]{7,20}$/, "Enter a valid phone number"),
    bannerUrl: z.url("Enter a valid URL").optional().or(z.literal("")),
    logoUrl: z.url("Enter a valid URL").optional().or(z.literal("")),
  })
  .refine((data) => new Date(data.endsAt) > new Date(data.startsAt), {
    message: "The event must end after it starts",
    path: ["endsAt"],
  })
  .refine((data) => data.mode !== "OFFLINE" || Boolean(data.venue?.trim()), {
    message: "Add a venue for an offline event",
    path: ["venue"],
  });

type EventFormValues = z.infer<typeof eventFormSchema>;

const defaults = (): EventFormValues => {
  const start = new Date();
  start.setDate(start.getDate() + 14);
  start.setHours(10, 0, 0, 0);

  const end = new Date(start);
  end.setHours(17, 0, 0, 0);

  return {
    name: "",
    category: "",
    description: "",
    startsAt: toDateInput(start),
    endsAt: toDateInput(end),
    mode: "OFFLINE",
    venue: "",
    onlineUrl: "",
    organizerName: "",
    contactEmail: "",
    contactPhone: "",
    bannerUrl: "",
    logoUrl: "",
  };
};

export function EventForm({
  event,
  organizerName,
  contactEmail,
  contactPhone,
  onSaved,
}: {
  event?: EventRecord;
  organizerName: string;
  contactEmail: string;
  contactPhone: string;
  onSaved?: (eventId: string) => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [serverError, setServerError] = useState("");
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: event
      ? {
          name: event.name,
          category: event.category,
          description: event.description,
          startsAt: toDateInput(event.startsAt),
          endsAt: toDateInput(event.endsAt),
          mode: event.mode,
          venue: event.venue ?? "",
          onlineUrl: event.onlineUrl ?? "",
          organizerName: event.organizerName,
          contactEmail: event.contactEmail,
          contactPhone: event.contactPhone,
          bannerUrl: event.bannerUrl ?? "",
          logoUrl: event.logoUrl ?? "",
        }
      : {
          ...defaults(),
          organizerName,
          contactEmail,
          contactPhone,
        },
  });

  const mode = watch("mode");
  const bannerUrl = watch("bannerUrl") ?? "";
  const logoUrl = watch("logoUrl") ?? "";

  const onSubmit = async (values: EventFormValues) => {
    setServerError("");

    const uploaded: string[] = [];
    const discardUploads = () => {
      for (const url of uploaded) {
        void api.del("/uploads", { url }).catch(() => undefined);
      }
    };

    // Images are uploaded only when the form is submitted. Picking a file,
    // changing your mind, or leaving the page never leaves an orphan behind.
    let bannerUrl = values.bannerUrl ?? "";
    let logoUrl = values.logoUrl ?? "";
    try {
      if (bannerFile) {
        const { url } = await api.upload(bannerFile);
        uploaded.push(url);
        bannerUrl = url;
      }
      if (logoFile) {
        const { url } = await api.upload(logoFile);
        uploaded.push(url);
        logoUrl = url;
      }
    } catch (error) {
      discardUploads();
      setServerError(
        error instanceof ApiError
          ? error.message
          : "That image could not be uploaded. Choose a JPG, PNG or WebP under 5 MB.",
      );
      return;
    }

    const payload = {
      ...values,
      bannerUrl,
      logoUrl,
      startsAt: new Date(values.startsAt).toISOString(),
      endsAt: new Date(values.endsAt).toISOString(),
    };

    try {
      if (event) {
        const response = await api.patch<{ event: EventRecord }>(`/events/${event.id}`, payload);
        setBannerFile(null);
        setLogoFile(null);
        reset({
          ...values,
          bannerUrl: response.event.bannerUrl ?? "",
          logoUrl: response.event.logoUrl ?? "",
        });
        toast.success("Event details saved");
        onSaved?.(event.id);
      } else {
        const response = await api.post<{ event: EventRecord }>("/events", payload);
        toast.success("Event created. Now build the page.");
        router.push(`/dashboard/events/${response.event.id}`);
      }
    } catch (error) {
      // The event was not saved, so any image uploaded for it is unused.
      discardUploads();
      if (error instanceof ApiError) {
        setServerError(error.message);
      } else {
        setServerError("Could not save the event. Check your connection and try again.");
      }
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <Field label="Event name" htmlFor="name" error={errors.name?.message}>
          <Input id="name" placeholder="TechFest 2027" {...register("name")} />
        </Field>
        <Field label="Category" htmlFor="category" error={errors.category?.message}>
          <Input
            id="category"
            list="event-categories"
            placeholder="Technology"
            {...register("category")}
          />
          <datalist id="event-categories">
            {["Technology", "Design", "Hackathon", "Workshop", "Cultural", "Sports", "Career"].map(
              (item) => (
                <option key={item} value={item} />
              ),
            )}
          </datalist>
        </Field>
      </div>

      <Field
        label="Description"
        htmlFor="description"
        hint="Shown on the public page. Two or three sentences is enough."
        error={errors.description?.message}
      >
        <Textarea id="description" rows={4} {...register("description")} />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Starts" htmlFor="startsAt" error={errors.startsAt?.message}>
          <Input id="startsAt" type="datetime-local" {...register("startsAt")} />
        </Field>
        <Field label="Ends" htmlFor="endsAt" error={errors.endsAt?.message}>
          <Input id="endsAt" type="datetime-local" {...register("endsAt")} />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Mode" htmlFor="mode" error={errors.mode?.message}>
          <Select id="mode" {...register("mode")}>
            <option value="OFFLINE">In person</option>
            <option value="ONLINE">Online</option>
          </Select>
        </Field>

        {mode === "OFFLINE" ? (
          <Field label="Venue" htmlFor="venue" error={errors.venue?.message}>
            <Input id="venue" placeholder="Bharat Mandapam, New Delhi" {...register("venue")} />
          </Field>
        ) : (
          <Field label="Joining link" htmlFor="onlineUrl" error={errors.onlineUrl?.message}>
            <Input id="onlineUrl" placeholder="https://zoom.us/j/..." {...register("onlineUrl")} />
          </Field>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Organizer name" htmlFor="organizerName" error={errors.organizerName?.message}>
          <Input id="organizerName" {...register("organizerName")} />
        </Field>
        <Field label="Contact email" htmlFor="contactEmail" error={errors.contactEmail?.message}>
          <Input id="contactEmail" type="email" {...register("contactEmail")} />
        </Field>
        <Field label="Contact phone" htmlFor="contactPhone" error={errors.contactPhone?.message}>
          <Input id="contactPhone" {...register("contactPhone")} />
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <ImageUpload
          label="Banner"
          value={bannerUrl}
          file={bannerFile}
          onSelect={setBannerFile}
          onRemove={() => {
            setBannerFile(null);
            setValue("bannerUrl", "", { shouldValidate: true });
          }}
          hint="Wide images work best — 1600×900 or larger."
        />
        <ImageUpload
          label="Event logo"
          value={logoUrl}
          file={logoFile}
          onSelect={setLogoFile}
          onRemove={() => {
            setLogoFile(null);
            setValue("logoUrl", "", { shouldValidate: true });
          }}
          hint="Optional. A square mark looks best."
        />
      </div>

      {errors.bannerUrl?.message ? (
        <p className="text-xs text-danger">{errors.bannerUrl.message}</p>
      ) : null}

      {serverError ? (
        <p className="rounded-md bg-accent-soft px-3 py-2 text-sm text-danger">{serverError}</p>
      ) : null}

      <div className="flex justify-end gap-2">
        <Button type="submit" loading={isSubmitting}>
          {event ? "Save changes" : "Create event"}
        </Button>
      </div>
    </form>
  );
}
