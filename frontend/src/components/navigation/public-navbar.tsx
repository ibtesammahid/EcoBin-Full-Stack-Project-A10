"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronDown, LayoutDashboard, LogOut, Menu, UserRound } from "lucide-react";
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
import { NotificationBell } from "@/components/dashboard/notification-bell";
import { Logo } from "@/components/shared/logo";
import { authClient } from "@/lib/auth-client";
import { dashboardPath, profilePath } from "@/lib/dashboard-path";
import { publicNavigation } from "@/lib/public-catalog.ts";
import { cn } from "@/lib/utils";

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "E";
}

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function PublicNavbar() {
  const { data, isPending } = authClient.useSession();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState("");
  const [scrolled, setScrolled] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const user = data?.user;
  const dashboard = dashboardPath(user?.role);
  const profile = profilePath(user?.role);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  async function logout() {
    setLoggingOut(true);
    setError("");
    try {
      const result = await authClient.signOut();
      if (result.error) {
        setError("Could not log out. Please try again.");
        return;
      }
      setMobileOpen(false);
      router.replace("/");
      router.refresh();
    } catch {
      setError("Could not reach the account service. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  }

  const navLinkClass = (href: string) =>
    cn(
      "relative inline-flex items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-200",
      "hover:bg-mint hover:text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
      isActive(pathname, href) ? "text-primary" : "text-body"
    );

  const accountLinks = user ? (
    <div className="flex items-center gap-2">
      <NotificationBell />
      <DropdownMenu>
        <DropdownMenuTrigger
          className="inline-flex items-center gap-2 rounded-xl border border-transparent bg-transparent px-2 py-1.5 text-sm font-medium text-heading transition-colors hover:bg-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60"
          aria-label="Open account menu"
          disabled={loggingOut}
        >
          <Avatar aria-label={`${user.name} avatar`} className="size-9 border border-border shadow-sm">
            {user.image && <AvatarImage src={user.image} alt="" />}
            <AvatarFallback className="bg-mint font-semibold text-primary">{initials(user.name)}</AvatarFallback>
          </Avatar>
          <span className="max-w-32 truncate">{user.name}</span>
          <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={10} className="w-56 rounded-xl border border-border bg-white p-1.5 shadow-lg">
          <DropdownMenuGroup>
            <DropdownMenuLabel className="px-2 py-2">
              <p className="text-sm font-semibold text-heading">{user.name}</p>
              <p className="truncate text-xs font-normal text-muted-foreground">{user.email}</p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem render={<Link href={dashboard} />} className="cursor-pointer rounded-lg px-2.5 py-2">
              <LayoutDashboard aria-hidden="true" className="size-4 text-primary" />
              Dashboard
            </DropdownMenuItem>
            <DropdownMenuItem render={<Link href={profile} />} className="cursor-pointer rounded-lg px-2.5 py-2">
              <UserRound aria-hidden="true" className="size-4 text-primary" />
              Profile
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={logout}
              disabled={loggingOut}
              className="cursor-pointer rounded-lg px-2.5 py-2 text-destructive focus:text-destructive"
            >
              <LogOut aria-hidden="true" className="size-4" />
              {loggingOut ? "Logging out..." : "Logout"}
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  ) : isPending ? (
    <span className="px-3 py-2 text-sm text-muted-foreground" role="status" aria-live="polite">Checking account...</span>
  ) : (
    <div className="flex items-center gap-2">
      <Button
        nativeButton={false}
        render={<Link href="/login" />}
        variant="outline"
        size="sm"
        className="min-w-[92px]"
      >
        Login
      </Button>
      <Button
        nativeButton={false}
        render={<Link href="/register" />}
        size="sm"
        className="min-w-[104px] shadow-md shadow-primary/15"
      >
        Register
      </Button>
    </div>
  );

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-40 border-b border-border/80 bg-white/90 backdrop-blur-md transition-shadow duration-200",
          scrolled ? "shadow-[0_8px_24px_rgba(16,42,33,0.08)]" : "shadow-sm shadow-black/[0.03]"
        )}
      >
        <div className="mx-auto flex min-h-[72px] w-full max-w-[var(--container-max)] items-center justify-between gap-4 px-gutter">
          <Link
            href="/"
            aria-label="ECOBIN home"
            className="shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <Logo />
          </Link>

          <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
            {publicNavigation.map((link) => {
              const active = isActive(pathname, link.href);
              return (
                <Link key={link.href} className={navLinkClass(link.href)} href={link.href} aria-current={active ? "page" : undefined}>
                  {link.label}
                  {active && <span aria-hidden="true" className="absolute inset-x-3 -bottom-1 h-0.5 rounded-full bg-primary" />}
                </Link>
              );
            })}
          </nav>

          <div className="hidden items-center gap-2 lg:flex">{accountLinks}</div>

          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <Button
              className="lg:hidden"
              type="button"
              variant="outline"
              size="icon"
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
              aria-controls="mobile-navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu aria-hidden="true" />
            </Button>
            <SheetContent side="right" className="w-[min(88vw,24rem)] border-l border-border bg-white p-0">
              <SheetHeader className="border-b border-border px-5 py-4">
                <SheetTitle>
                  <Link href="/" aria-label="ECOBIN home" onClick={() => setMobileOpen(false)} className="inline-flex rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
                    <Logo />
                  </Link>
                </SheetTitle>
              </SheetHeader>
              <nav id="mobile-navigation" aria-label="Mobile navigation" className="flex flex-col gap-1 px-4 py-4">
                {publicNavigation.map((link) => {
                  const active = isActive(pathname, link.href);
                  return (
                    <Link
                      key={link.href}
                      className={cn(
                        "rounded-xl px-3 py-3 text-base font-medium transition-colors hover:bg-mint hover:text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        active ? "bg-mint text-primary" : "text-body"
                      )}
                      href={link.href}
                      onClick={() => setMobileOpen(false)}
                      aria-current={active ? "page" : undefined}
                    >
                      {link.label}
                    </Link>
                  );
                })}
                <div className="my-2 border-t border-border" />
                {user ? (
                  <>
                    <div className="flex items-center gap-3 rounded-xl bg-mint/60 px-3 py-3">
                      <Avatar aria-label={`${user.name} avatar`} className="size-10 border border-border">
                        {user.image && <AvatarImage src={user.image} alt="" />}
                        <AvatarFallback className="bg-white font-semibold text-primary">{initials(user.name)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-heading">{user.name}</p>
                        <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                      </div>
                    </div>
                    <Link className="mt-1 flex items-center gap-2 rounded-xl px-3 py-3 font-medium text-primary hover:bg-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" href={dashboard} onClick={() => setMobileOpen(false)}>
                      <LayoutDashboard aria-hidden="true" className="size-4" /> Dashboard
                    </Link>
                    <Link className="flex items-center gap-2 rounded-xl px-3 py-3 font-medium text-body hover:bg-mint hover:text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" href={profile} onClick={() => setMobileOpen(false)}>
                      <UserRound aria-hidden="true" className="size-4" /> Profile
                    </Link>
                    <Button className="mt-2 w-full justify-center" type="button" variant="outline" disabled={loggingOut} onClick={logout}>
                      <LogOut aria-hidden="true" className="size-4" />
                      {loggingOut ? "Logging out..." : "Logout"}
                    </Button>
                  </>
                ) : isPending ? (
                  <span className="px-3 py-3 text-sm text-muted-foreground" role="status" aria-live="polite">Checking account...</span>
                ) : (
                  <>
                    <Button nativeButton={false} render={<Link href="/login" onClick={() => setMobileOpen(false)} />} variant="outline" className="mt-1 w-full justify-center">
                      Login
                    </Button>
                    <Button nativeButton={false} render={<Link href="/register" onClick={() => setMobileOpen(false)} />} className="mt-2 w-full justify-center">
                      Register
                    </Button>
                  </>
                )}
                {error && <p className="px-3 py-2 text-sm text-destructive" role="alert">{error}</p>}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
        {error && <p className="mx-auto max-w-[var(--container-max)] px-gutter pb-2 text-sm text-destructive" role="alert">{error}</p>}
      </header>
    </>
  );
}
