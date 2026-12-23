"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Building2, CalendarPlus, ClipboardList, CreditCard, LayoutDashboard,
  LogOut, MapPin, Menu, PanelLeftClose, PanelLeftOpen, Recycle, UserRound, Users, type LucideIcon,
} from "lucide-react";
import { NotificationBell } from "@/components/dashboard/notification-bell.tsx";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Logo } from "@/components/shared/logo";
import { authClient } from "@/lib/auth-client";
import { type DashboardRole, profilePath } from "@/lib/dashboard-path";
import { dashboardNavigation, isNavigationActive, type DashboardNavItem } from "@/lib/dashboard-navigation";
import { cn } from "@/lib/utils";

const navigationIcons: Record<DashboardNavItem["icon"], LucideIcon> = {
  dashboard: LayoutDashboard,
  pickup: CalendarPlus,
  requests: ClipboardList,
  payments: CreditCard,
  recycling: Recycle,
  categories: Recycle,
  operators: Users,
  areas: MapPin,
  centers: Building2,
  profile: UserRound,
};

const navGroups: Record<DashboardRole, { label: string; items: DashboardNavItem["href"][] }[]> = {
  CUSTOMER: [
    { label: "Overview", items: ["/dashboard"] },
    { label: "Pickups", items: ["/dashboard/request-pickup", "/dashboard/requests"] },
    { label: "Billing", items: ["/dashboard/payments"] },
    { label: "Account", items: ["/dashboard/profile"] },
  ],
  OPERATOR: [
    { label: "Overview", items: ["/operator/dashboard"] },
    { label: "Operations", items: ["/operator/requests", "/operator/recycling"] },
    { label: "Account", items: ["/operator/profile"] },
  ],
  ADMIN: [
    { label: "Overview", items: ["/admin/dashboard"] },
    { label: "Management", items: ["/admin/categories", "/admin/operators", "/admin/areas", "/admin/recycling-centers"] },
    { label: "Operations", items: ["/admin/requests"] },
    { label: "Account", items: ["/admin/profile"] },
  ],
};

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "E";
}

function getGroups(role: DashboardRole) {
  const items = dashboardNavigation[role];
  const byHref = new Map(items.map((item) => [item.href, item]));
  return navGroups[role]
    .map((group) => ({ label: group.label, items: group.items.map((href) => byHref.get(href)).filter(Boolean) as DashboardNavItem[] }))
    .filter((group) => group.items.length > 0);
}

function SidebarLinks({
  role,
  collapsed = false,
  onNavigate,
}: {
  role: DashboardRole;
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const groups = getGroups(role);

  return (
    <nav aria-label="Dashboard navigation" className="space-y-5">
      {groups.map((group) => (
        <div key={group.label} className="space-y-1.5">
          {!collapsed && (
            <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/90">
              {group.label}
            </p>
          )}
          {collapsed && <div className="mx-auto mb-2 h-px w-8 bg-border" aria-hidden="true" />}
          <div className="space-y-1">
            {group.items.map(({ href, label, icon }) => {
              const Icon = navigationIcons[icon];
              const active = isNavigationActive(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  title={collapsed ? label : undefined}
                  className={cn(
                    "group relative flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-[background-color,color,box-shadow,padding] duration-200",
                    active
                      ? "bg-primary text-primary-foreground shadow-sm shadow-primary/15"
                      : "text-body hover:bg-mint/70 hover:text-heading",
                    collapsed && "justify-center px-0"
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-full bg-accent transition-opacity duration-200",
                      active ? "opacity-100" : "opacity-0 group-hover:opacity-40"
                    )}
                  />
                  <Icon aria-hidden="true" className={cn("size-4 shrink-0", active ? "text-primary-foreground" : "text-muted-foreground group-hover:text-primary")} />
                  {!collapsed && <span className="truncate">{label}</span>}
                  {collapsed && <span className="sr-only">{label}</span>}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

export function DashboardShell({ role, name, email, image, children }: {
  role: DashboardRole;
  name: string;
  email: string;
  image?: string | null;
  children: ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const pathname = usePathname();
  const router = useRouter();
  const profile = profilePath(role);
  const roleLabel = role.charAt(0) + role.slice(1).toLowerCase();
  const activeItem = dashboardNavigation[role].find((item) => isNavigationActive(pathname, item.href));
  const pageTitle = activeItem?.label ?? "Workspace";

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

  return (
    <div className="flex min-h-svh w-full flex-col bg-muted/25 text-foreground">
      <a href="#workspace-content" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:text-sm focus:shadow">Skip to workspace</a>

      <header className="sticky top-0 z-30 border-b border-border/80 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/90">
        <div className="flex min-h-16 w-full items-center justify-between gap-3 px-3 sm:px-5 lg:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <Button
                className="lg:hidden"
                type="button"
                variant="outline"
                size="icon"
                aria-label="Open dashboard navigation"
                aria-expanded={mobileOpen}
                onClick={() => setMobileOpen(true)}
              >
                <Menu aria-hidden="true" />
              </Button>
              <SheetContent side="left" className="w-[min(88vw,20rem)] border-border/80 bg-white p-0">
                <SheetHeader className="border-b border-border/70 px-5 py-4">
                  <SheetTitle>
                    <Link href="/" aria-label="ECOBIN home" onClick={() => setMobileOpen(false)} className="inline-flex rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <Logo />
                    </Link>
                  </SheetTitle>
                  <p className="pt-2 text-xs font-semibold uppercase tracking-[0.16em] text-primary">{roleLabel} workspace</p>
                </SheetHeader>
                <div className="px-4 py-4">
                  <div className="mb-5 rounded-xl border border-border/70 bg-mint/30 px-3 py-3">
                    <p className="truncate text-sm font-semibold text-heading">{name}</p>
                    <p className="truncate text-xs text-muted-foreground">{email}</p>
                  </div>
                  <SidebarLinks role={role} onNavigate={() => setMobileOpen(false)} />
                </div>
              </SheetContent>
            </Sheet>

            <Link className="hidden shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 lg:inline-flex" href="/" aria-label="ECOBIN home">
              <Logo />
            </Link>

            <div className="min-w-0 lg:border-l lg:border-border/70 lg:pl-4">
              <p className="hidden text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground sm:block">{roleLabel} workspace</p>
              <div className="flex items-center gap-2">
                <Link className="shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden" href="/" aria-label="ECOBIN home">
                  <Logo className="text-lg [&_span]:size-8 [&_svg]:size-5" />
                </Link>
                <h1 className="truncate font-heading text-base font-semibold text-heading sm:text-lg">{pageTitle}</h1>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <NotificationBell />

            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Open profile menu"
                className="flex min-w-0 items-center gap-2 rounded-xl border border-transparent p-1.5 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 data-popup-open:bg-muted sm:pr-3"
              >
                <Avatar className="size-9 border border-border/70">
                  {image && <AvatarImage src={image} alt="" />}
                  <AvatarFallback className="bg-mint text-primary">{initials(name)}</AvatarFallback>
                </Avatar>
                <span className="hidden max-w-36 text-left sm:block">
                  <span className="block truncate text-sm font-semibold text-heading">{name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{roleLabel}</span>
                </span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={8} className="w-64 rounded-xl border-border/80 p-1.5">
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="px-2 py-2">
                    <span className="block truncate text-sm font-semibold text-heading">{name}</span>
                    <span className="block truncate text-xs font-normal text-muted-foreground">{email}</span>
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => router.push(profile)} className="cursor-pointer rounded-lg px-2.5 py-2">
                  <UserRound aria-hidden="true" />
                  <span>Profile</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  disabled={loggingOut}
                  onClick={() => void logout()}
                  className="cursor-pointer rounded-lg px-2.5 py-2"
                >
                  <LogOut aria-hidden="true" />
                  <span>{loggingOut ? "Logging out..." : "Log out"}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        {logoutError && <p className="border-t border-destructive/10 bg-destructive/[0.03] px-4 py-2 text-right text-sm text-destructive" role="alert">{logoutError}</p>}
      </header>

      <div className="flex w-full flex-1">
        <aside
          className={cn(
            "sticky top-16 hidden h-[calc(100svh-4rem)] shrink-0 flex-col border-r border-border/80 bg-white transition-[width] duration-200 ease-out lg:flex",
            collapsed ? "w-[5.25rem]" : "w-72"
          )}
        >
          <div className={cn("flex items-center border-b border-border/70 px-4 py-4", collapsed ? "justify-center px-2" : "justify-between")}>
            {!collapsed && <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Navigation</p>}
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-pressed={collapsed}
              onClick={() => setCollapsed((value) => !value)}
              className="text-muted-foreground hover:text-heading"
            >
              {collapsed ? <PanelLeftOpen aria-hidden="true" /> : <PanelLeftClose aria-hidden="true" />}
            </Button>
          </div>

          <div className={cn("flex-1 overflow-y-auto py-5", collapsed ? "px-2" : "px-4")}>
            <SidebarLinks role={role} collapsed={collapsed} />
          </div>

          <div className={cn("border-t border-border/70 py-4", collapsed ? "px-2" : "px-4")}>
            <div className={cn("rounded-xl border border-border/70 bg-muted/30", collapsed ? "px-2 py-3" : "px-3 py-3")}>
              {!collapsed ? (
                <>
                  <p className="truncate text-sm font-semibold text-heading">{name}</p>
                  <p className="truncate pt-0.5 text-xs text-muted-foreground">{roleLabel} account</p>
                </>
              ) : (
                <div className="flex justify-center" title={`${name} (${roleLabel})`}>
                  <Avatar className="size-8 border border-border/70">
                    {image && <AvatarImage src={image} alt="" />}
                    <AvatarFallback className="bg-mint text-[11px] text-primary">{initials(name)}</AvatarFallback>
                  </Avatar>
                </div>
              )}
            </div>
          </div>
        </aside>

        <main id="workspace-content" tabIndex={-1} className="min-w-0 flex-1">
          <div className="mx-auto w-full max-w-[100rem] px-gutter py-6 sm:py-8 lg:py-10">
            <div className="min-h-[calc(100svh-8rem)] rounded-2xl border border-border/70 bg-background/60 p-0">
              <div className="px-0 py-0 sm:px-0">
                {children}
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

