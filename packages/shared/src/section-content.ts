import { z } from "zod";
import type { SectionType } from "./types";

const shortText = z.string().trim().max(160);

export const aboutContentSchema = z.object({
  body: z.string().trim().min(1, "Please write something about the event").max(5000),
});

export const highlightsContentSchema = z.object({
  items: z.array(shortText.min(1)).min(1, "Add at least one highlight").max(12),
});

export const scheduleContentSchema = z.object({
  items: z
    .array(
      z.object({
        time: shortText.min(1, "Time is required"),
        title: shortText.min(1, "Title is required"),
        speaker: shortText.optional().or(z.literal("")),
        description: z.string().trim().max(600).optional().or(z.literal("")),
      }),
    )
    .max(40),
});

export const speakersContentSchema = z.object({
  items: z
    .array(
      z.object({
        name: shortText.min(1, "Name is required"),
        role: shortText.min(1, "Role is required"),
        bio: z.string().trim().max(600).optional().or(z.literal("")),
        imageUrl: z.string().url().optional().or(z.literal("")),
      }),
    )
    .max(24),
});

export const sponsorsContentSchema = z.object({
  items: z
    .array(
      z.object({
        name: shortText.min(1, "Name is required"),
        logoUrl: z.string().url().optional().or(z.literal("")),
        url: z.string().url().optional().or(z.literal("")),
      }),
    )
    .max(24),
});

export const venueContentSchema = z.object({
  name: shortText.min(1, "Venue name is required"),
  address: z.string().trim().min(1, "Address is required").max(400),
  mapUrl: z.string().url().optional().or(z.literal("")),
  notes: z.string().trim().max(600).optional().or(z.literal("")),
});

export const faqsContentSchema = z.object({
  items: z
    .array(
      z.object({
        question: shortText.min(1, "Question is required"),
        answer: z.string().trim().min(1, "Answer is required").max(1200),
      }),
    )
    .max(30),
});

export const contactContentSchema = z.object({
  email: z.string().trim().email("Enter a valid email"),
  phone: z.string().trim().min(7).max(20),
  note: z.string().trim().max(400).optional().or(z.literal("")),
});

export const sectionContentSchemas = {
  ABOUT: aboutContentSchema,
  HIGHLIGHTS: highlightsContentSchema,
  SCHEDULE: scheduleContentSchema,
  SPEAKERS: speakersContentSchema,
  SPONSORS: sponsorsContentSchema,
  VENUE: venueContentSchema,
  FAQS: faqsContentSchema,
  CONTACT: contactContentSchema,
} satisfies Record<SectionType, z.ZodTypeAny>;

export function parseSectionContent(type: SectionType, content: unknown) {
  return sectionContentSchemas[type].parse(content);
}

type SectionContentMap = {
  ABOUT: z.infer<typeof aboutContentSchema>;
  HIGHLIGHTS: z.infer<typeof highlightsContentSchema>;
  SCHEDULE: z.infer<typeof scheduleContentSchema>;
  SPEAKERS: z.infer<typeof speakersContentSchema>;
  SPONSORS: z.infer<typeof sponsorsContentSchema>;
  VENUE: z.infer<typeof venueContentSchema>;
  FAQS: z.infer<typeof faqsContentSchema>;
  CONTACT: z.infer<typeof contactContentSchema>;
};

export type SectionContent<T extends SectionType> = SectionContentMap[T];

export const defaultSectionContent: { [K in SectionType]: SectionContentMap[K] } = {
  ABOUT: { body: "" },
  HIGHLIGHTS: { items: [""] },
  SCHEDULE: { items: [{ time: "", title: "", speaker: "", description: "" }] },
  SPEAKERS: { items: [{ name: "", role: "", bio: "", imageUrl: "" }] },
  SPONSORS: { items: [{ name: "", logoUrl: "", url: "" }] },
  VENUE: { name: "", address: "", mapUrl: "", notes: "" },
  FAQS: { items: [{ question: "", answer: "" }] },
  CONTACT: { email: "", phone: "", note: "" },
};

export const defaultSections = () =>
  (
    [
      ["ABOUT", true],
      ["HIGHLIGHTS", true],
      ["SCHEDULE", true],
      ["SPEAKERS", true],
      ["SPONSORS", true],
      ["VENUE", true],
      ["FAQS", true],
      ["CONTACT", true],
    ] as const
  ).map(([type, isVisible], position) => ({
    type,
    position,
    isVisible,
    content: defaultSectionContent[type],
  }));
