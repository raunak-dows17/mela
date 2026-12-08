import { sectionHasContent } from "@mela/shared";
import type { EventSection } from "@/lib/types";

export const hasSectionContent = (section: EventSection) =>
  sectionHasContent(section.type, section.content);

export const sectionLabels: Record<string, string> = {
  ABOUT: "About the event",
  HIGHLIGHTS: "Highlights",
  SCHEDULE: "Schedule",
  SPEAKERS: "Speakers & guests",
  SPONSORS: "Sponsors",
  VENUE: "Venue details",
  FAQS: "FAQs",
  CONTACT: "Contact",
};
