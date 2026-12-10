// Dates on the public event page are rendered on the server and hydrated on the
// client. Formatting them in the viewer's timezone would produce different text
// on each side, so the public page pins them to the event's local time (IST),
// which is also what the confirmation email uses. The dashboard keeps using the
// viewer's timezone because it is client-rendered only.
const PUBLIC_TIME_ZONE = "Asia/Kolkata";

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});

const timeFormatter = new Intl.DateTimeFormat("en-IN", {
  hour: "numeric",
  minute: "2-digit",
});

const publicDateFormatter = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: PUBLIC_TIME_ZONE,
});

const publicTimeFormatter = new Intl.DateTimeFormat("en-IN", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: PUBLIC_TIME_ZONE,
});

export const formatDate = (value: string | Date) => dateFormatter.format(new Date(value));

export const formatTime = (value: string | Date) => timeFormatter.format(new Date(value));

export const formatRange = (start: string | Date, end: string | Date) => {
  const startDate = new Date(start);
  const endDate = new Date(end);
  const sameDay = startDate.toDateString() === endDate.toDateString();

  return sameDay
    ? `${formatDate(startDate)} · ${formatTime(startDate)} - ${formatTime(endDate)}`
    : `${formatDate(startDate)} - ${formatDate(endDate)}`;
};

export const formatDateTime = (value: string | Date) =>
  `${formatDate(value)}, ${formatTime(value)}`;

export const formatPublicDate = (value: string | Date) =>
  publicDateFormatter.format(new Date(value));

export const formatPublicDateTime = (value: string | Date) =>
  `${formatPublicDate(value)}, ${publicTimeFormatter.format(new Date(value))}`;

export const formatPublicRange = (start: string | Date, end: string | Date) => {
  const startDate = new Date(start);
  const endDate = new Date(end);
  const sameDay =
    publicDateFormatter.format(startDate) === publicDateFormatter.format(endDate);

  return sameDay
    ? `${formatPublicDate(startDate)} · ${publicTimeFormatter.format(startDate)} - ${publicTimeFormatter.format(endDate)}`
    : `${formatPublicDate(startDate)} - ${formatPublicDate(endDate)}`;
};

export const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

export const toDateInput = (value: string | Date | null) => {
  if (!value) return "";
  const date = new Date(value);
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 16);
};

export const statusLabel = (status: string) =>
  status.charAt(0) + status.slice(1).toLowerCase().replace("_", " ");
