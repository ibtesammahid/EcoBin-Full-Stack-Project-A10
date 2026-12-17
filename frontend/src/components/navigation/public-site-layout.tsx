import type { ReactNode } from "react";
import { PublicNavbar } from "@/components/navigation/public-navbar";
import { SiteFooter } from "@/components/navigation/site-footer";

export function PublicSiteLayout({ children }: { children: ReactNode }) {
  return <div className="flex min-h-svh flex-col">
    <PublicNavbar />
    <div className="flex-1">{children}</div>
    <SiteFooter />
  </div>;
}
