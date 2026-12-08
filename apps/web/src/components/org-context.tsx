"use client";

import { createContext, useContext } from "react";
import type { Organization } from "@/lib/types";

const OrgContext = createContext<Organization | null>(null);

export const OrgProvider = OrgContext.Provider;

export function useOrg() {
  const org = useContext(OrgContext);
  if (!org) throw new Error("useOrg must be used inside the dashboard layout");
  return org;
}
