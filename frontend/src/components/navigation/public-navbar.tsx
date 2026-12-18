"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Menu } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Logo } from "@/components/shared/logo";
import { authClient } from "@/lib/auth-client";
import { dashboardPath, profilePath } from "@/lib/dashboard-path";

const publicLinks = [
  { href: "/", label: "Home" },
  { href: "/#about", label: "About Us" },
  { href: "/#services", label: "Services" },
  { href: "/#categories", label: "Categories" },
];

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join("") || "E";
}

export function PublicNavbar() {
  const { data, isPending } = authClient.useSession();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const user = data?.user;
  const dashboard = dashboardPath(user?.role);
  const profile = profilePath(user?.role);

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

  const accountLinks = user ? <>
    <Link className="rounded-lg px-3 py-2 text-sm font-medium text-primary hover:bg-muted" href={dashboard}>Dashboard</Link>
    <Link className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted" href={profile}>Profile</Link>
    <div className="flex items-center gap-2 px-2 py-1.5">
      <Avatar aria-label={`${user.name} avatar`}>{user.image && <AvatarImage src={user.image} alt="" />}<AvatarFallback>{initials(user.name)}</AvatarFallback></Avatar>
      <span className="max-w-32 truncate text-sm font-medium text-heading">{user.name}</span>
    </div>
    <Button type="button" variant="outline" size="sm" disabled={loggingOut} onClick={logout}>
      {loggingOut ? "Logging out…" : "Logout"}
    </Button>
  </> : isPending ? <span className="px-3 py-2 text-sm text-muted-foreground" role="status">Checking account…</span> : <>
    <Link className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted" href="/login">Login</Link>
    <Button render={<Link href="/register" />} size="sm">Register</Button>
  </>;

  return <>
    <header className="sticky top-0 z-30 border-b bg-background/95 shadow-sm backdrop-blur">
      <div className="mx-auto flex min-h-16 w-full max-w-7xl items-center justify-between gap-4 px-gutter">
        <Link href="/" aria-label="ECOBIN home" className="shrink-0"><Logo /></Link>
        <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
          {publicLinks.map(link => <Link key={link.href} className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted" href={link.href}>{link.label}</Link>)}
        </nav>
        <div className="hidden items-center gap-1 lg:flex">{accountLinks}</div>
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <Button className="lg:hidden" type="button" variant="outline" size="icon" aria-label="Open navigation menu" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}>
            <Menu aria-hidden="true" />
          </Button>
          <SheetContent side="right" className="w-[min(88vw,24rem)]">
            <SheetHeader>
              <SheetTitle><Link href="/" aria-label="ECOBIN home" onClick={() => setMobileOpen(false)}><Logo /></Link></SheetTitle>
            </SheetHeader>
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1 px-4">
              {publicLinks.map(link => <Link key={link.href} className="rounded-lg px-3 py-3 text-base font-medium hover:bg-muted" href={link.href} onClick={() => setMobileOpen(false)}>{link.label}</Link>)}
              <div className="my-2 border-t" />
              {user ? <>
                <Link className="rounded-lg px-3 py-3 font-medium text-primary hover:bg-muted" href={dashboard} onClick={() => setMobileOpen(false)}>Dashboard</Link>
                <Link className="rounded-lg px-3 py-3 font-medium hover:bg-muted" href={profile} onClick={() => setMobileOpen(false)}>Profile</Link>
                <div className="flex items-center gap-3 px-3 py-2">
                  <Avatar aria-label={`${user.name} avatar`}>{user.image && <AvatarImage src={user.image} alt="" />}<AvatarFallback>{initials(user.name)}</AvatarFallback></Avatar>
                  <span className="text-sm font-medium text-heading">{user.name}</span>
                </div>
                <Button className="mt-2 w-full" type="button" variant="outline" disabled={loggingOut} onClick={logout}>
                  {loggingOut ? "Logging out…" : "Logout"}
                </Button>
              </> : isPending ? <span className="px-3 py-3 text-sm text-muted-foreground" role="status">Checking account…</span> : <>
                <Link className="rounded-lg px-3 py-3 font-medium hover:bg-muted" href="/login" onClick={() => setMobileOpen(false)}>Login</Link>
                <Button render={<Link href="/register" onClick={() => setMobileOpen(false)} />} className="mt-2 w-full">Register</Button>
              </>}
              {error && <p className="px-3 py-2 text-sm text-destructive" role="alert">{error}</p>}
            </nav>
          </SheetContent>
        </Sheet>
      </div>
      {error && <p className="mx-auto max-w-7xl px-gutter pb-2 text-sm text-destructive lg:hidden" role="alert">{error}</p>}
    </header>
  </>;
}
