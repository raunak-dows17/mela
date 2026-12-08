import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { EventPageView } from "@/components/event-page/event-page-view";
import type { PublicEventResponse } from "@/lib/types";

const apiUrl = process.env.API_URL ?? "http://localhost:4000";

const getEvent = cache(async (slug: string) => {
  const response = await fetch(`${apiUrl}/api/public/events/${slug}`, { cache: "no-store" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Could not load event (${response.status})`);
  return (await response.json()) as PublicEventResponse;
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await getEvent(slug).catch(() => null);
  if (!data) return { title: "Event not found" };

  return {
    title: `${data.event.name} · ${data.organization.name}`,
    description: data.event.description.slice(0, 160),
    openGraph: {
      title: data.event.name,
      description: data.event.description.slice(0, 160),
      images: data.event.bannerUrl ? [{ url: data.event.bannerUrl }] : undefined,
    },
  };
}

export default async function PublicEventPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getEvent(slug);
  if (!data) notFound();

  return <EventPageView data={data} />;
}
