"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CalendarDays, LayoutDashboard, LogOut, Menu, Plus, Settings, X } from "lucide-react";
import { api } from "@/lib/api";
import { initials } from "@/lib/format";
import type { Organization } from "@/lib/types";
import { Button, Spinner, cn } from "@/components/ui";
import { OrgProvider } from "@/components/org-context";
import { OrgSettings } from "@/components/org-settings";

const nav = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/events", label: "Events", icon: CalendarDays },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [org, setOrg] = useState<Organization | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    api
      .get<{ organization: Organization }>("/auth/me")
      .then((response) => setOrg(response.organization))
      .catch(() => router.replace("/login"));
  }, [router]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const logout = async () => {
    await api.post("/auth/logout").catch(() => undefined);
    router.replace("/login");
  };

  if (!org) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }

  const isActive = (href: string) =>
    href === "/dashboard" ? pathname === href : pathname.startsWith(href);

  const sidebar = (
    <div className="flex h-full flex-col">
      <Link href="/dashboard" className="flex items-center gap-2 px-2 py-1">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-cream">
          m
        </span>
        <span className="text-lg font-medium tracking-tight">Mela</span>
      </Link>

      <div className="mt-8 space-y-1">
        {nav.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm",
                isActive(item.href)
                  ? "bg-ink text-cream"
                  : "text-muted hover:bg-line/40 hover:text-ink",
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </div>

      <div className="mt-6 px-1">
        <Link href="/dashboard/events/new">
          <Button size="sm" className="w-full">
            <Plus className="h-4 w-4" />
            New event
          </Button>
        </Link>
      </div>

      <div className="mt-auto border-t border-line pt-4">
        <button
          type="button"
          onClick={() => {
            setMenuOpen(false);
            setSettingsOpen(true);
          }}
          className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-line/40"
        >
          {org.logoUrl ? (
            <img
              src={org.logoUrl}
              alt=""
              className="h-9 w-9 rounded-full border border-line object-cover"
            />
          ) : (
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-line text-xs font-medium">
              {initials(org.name)}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{org.name}</p>
            <p className="truncate text-xs text-muted">{org.email}</p>
          </div>
          <Settings className="h-4 w-4 shrink-0 text-muted" aria-hidden />
          <span className="sr-only">Organisation settings</span>
        </button>
        <button
          onClick={logout}
          className="mt-2 flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-muted hover:bg-line/40 hover:text-ink"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <OrgProvider value={org}>
      <div className="min-h-screen bg-cream">
        <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-line bg-paper px-4 py-6 lg:flex">
          {sidebar}
        </aside>

        <div className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-cream/95 px-4 py-3 backdrop-blur lg:hidden">
          <Link href="/dashboard" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-cream">
              m
            </span>
            <span className="font-medium">Mela</span>
          </Link>
          <button
            onClick={() => setMenuOpen(true)}
            className="rounded-md p-2 text-muted hover:bg-line/50"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>

        {menuOpen ? (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div
              className="absolute inset-0 bg-ink/40"
              onClick={() => setMenuOpen(false)}
              aria-hidden
            />
            <div className="absolute inset-y-0 left-0 w-72 border-r border-line bg-paper px-4 py-5">
              <button
                onClick={() => setMenuOpen(false)}
                className="absolute right-3 top-3 rounded-md p-2 text-muted hover:bg-line/50"
                aria-label="Close menu"
              >
                <X className="h-4 w-4" />
              </button>
              {sidebar}
            </div>
          </div>
        ) : null}

        <main className="px-4 py-6 sm:px-6 lg:ml-64 lg:px-10 lg:py-10">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>

        <OrgSettings
          org={org}
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          onSaved={(updated) => setOrg(updated)}
        />
      </div>
    </OrgProvider>
  );
}
