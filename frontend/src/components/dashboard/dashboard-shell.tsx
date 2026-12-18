"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Bell, Building2, CalendarPlus, ClipboardList, CreditCard, LayoutDashboard,
  MapPin, Menu, Recycle, Users, type LucideIcon,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Logo } from "@/components/shared/logo";
import { authClient } from "@/lib/auth-client";
import { type DashboardRole, profilePath } from "@/lib/dashboard-path";
import { dashboardNavigation, isNavigationActive } from "@/lib/dashboard-navigation";

const navigationIcons: Record<(typeof dashboardNavigation)[DashboardRole][number]["icon"], LucideIcon> = {
  dashboard: LayoutDashboard,
  pickup: CalendarPlus,
  requests: ClipboardList,
  payments: CreditCard,
  recycling: Recycle,
  categories: Recycle,
  operators: Users,
  areas: MapPin,
  centers: Building2,
  profile: Users,
};

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join("") || "E";
}

function SidebarLinks({ role, onNavigate }: { role: DashboardRole; onNavigate?: () => void }) {
  const pathname = usePathname();
  return <nav aria-label="Dashboard navigation" className="space-y-1">
    {dashboardNavigation[role].map(({ href, label, icon }) => {
      const Icon = navigationIcons[icon];
      const active = isNavigationActive(pathname, href);
      return <Link key={href} href={href} onClick={onNavigate} aria-current={active ? "page" : undefined}
        className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${active ? "bg-primary text-primary-foreground shadow-sm" : "text-body hover:bg-muted hover:text-heading"}`}>
        <Icon aria-hidden="true" className="size-4 shrink-0" />
        <span>{label}</span>
      </Link>;
    })}
  </nav>;
}

export function DashboardShell({ role, name, email, image, children }: {
  role: DashboardRole;
  name: string;
  email: string;
  image?: string | null;
  children: ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const router = useRouter();
  const profile = profilePath(role);
  const roleLabel = role.charAt(0) + role.slice(1).toLowerCase();

  async function logout() {
    setLoggingOut(true);
    setLogoutError("");
    try {
      const result = await authClient.signOut();
      if (result.error) {
        setLogoutError("Could not log out. Please try again.");
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setLogoutError("Could not reach the account service. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  }

  return <div className="flex min-h-svh w-full flex-col bg-background">
    <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
      <div className="flex min-h-16 w-full items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <Button className="lg:hidden" type="button" variant="outline" size="icon" aria-label="Open dashboard navigation" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}>
              <Menu aria-hidden="true" />
            </Button>
            <SheetContent side="left" className="w-[min(88vw,20rem)]">
              <SheetHeader>
                <SheetTitle><Link href="/" aria-label="ECOBIN home" onClick={() => setMobileOpen(false)}><Logo /></Link></SheetTitle>
              </SheetHeader>
              <div className="px-4 pb-4">
                <p className="truncate text-sm font-semibold text-heading">{name}</p>
                <p className="truncate text-xs text-muted-foreground">{roleLabel} account</p>
              </div>
              <div className="px-3"><SidebarLinks role={role} onNavigate={() => setMobileOpen(false)} /></div>
            </SheetContent>
          </Sheet>
          <Link className="shrink-0" href="/" aria-label="ECOBIN home"><Logo /></Link>
          <span className="hidden border-l pl-3 text-sm font-medium text-muted-foreground sm:inline">{roleLabel} workspace</span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <details className="relative">
            <summary aria-label="Notifications" title="Notifications" className="grid size-10 cursor-pointer list-none place-items-center rounded-lg border bg-background text-heading hover:bg-muted [&::-webkit-details-marker]:hidden">
              <Bell aria-hidden="true" className="size-5" />
            </summary>
            <div className="absolute right-0 z-40 mt-2 w-64 rounded-xl border bg-card p-4 text-sm shadow-lg">
              <p className="font-semibold text-heading">Notifications</p>
              <p className="mt-2 text-muted-foreground">No new notifications.</p>
            </div>
          </details>
          <Link href={profile} className="flex min-w-0 items-center gap-2 rounded-xl p-1.5 hover:bg-muted" aria-label={`Profile for ${name}`}>
            <Avatar>{image && <AvatarImage src={image} alt="" />}<AvatarFallback>{initials(name)}</AvatarFallback></Avatar>
            <span className="hidden max-w-36 sm:block">
              <span className="block truncate text-sm font-semibold text-heading">{name}</span>
              <span className="block truncate text-xs text-muted-foreground">{email}</span>
            </span>
          </Link>
          <Button type="button" variant="ghost" size="sm" disabled={loggingOut} onClick={logout}>
            {loggingOut ? "Logging out…" : <><span className="hidden sm:inline">Logout</span><span className="sm:hidden">Log out</span></>}
          </Button>
        </div>
      </div>
      {logoutError && <p className="px-4 pb-2 text-right text-sm text-destructive" role="alert">{logoutError}</p>}
    </header>

    <div className="flex w-full flex-1">
      <aside className="sticky top-16 hidden h-[calc(100svh-4rem)] w-64 shrink-0 flex-col border-r bg-card px-4 py-6 lg:flex">
        <p className="mb-4 px-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Workspace</p>
        <SidebarLinks role={role} />
        <div className="mt-auto border-t pt-4">
          <p className="truncate px-3 text-sm font-semibold text-heading">{name}</p>
          <p className="truncate px-3 pt-1 text-xs text-muted-foreground">{roleLabel}</p>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-gutter py-8 sm:py-10">{children}</main>
    </div>
  </div>;
}
