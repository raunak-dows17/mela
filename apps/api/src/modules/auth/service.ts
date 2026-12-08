import type { Organization } from "@prisma/client";

/** The only shape of an organization that ever leaves the API. */
export const toPublicOrg = (org: Organization) => ({
  id: org.id,
  name: org.name,
  email: org.email,
  phone: org.phone,
  logoUrl: org.logoUrl,
  description: org.description,
  createdAt: org.createdAt,
});
