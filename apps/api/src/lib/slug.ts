const RESERVED = new Set(["new", "api", "event", "dashboard", "login", "signup"]);

export function slugify(input: string) {
  const base = input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");

  if (!base || RESERVED.has(base)) {
    return `event-${Date.now().toString(36)}`;
  }
  return base;
}
