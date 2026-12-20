import type { ReactNode } from "react";
import { PublicNavbar } from "@/components/navigation/public-navbar";
import { SiteFooter } from "@/components/navigation/site-footer";

export function PublicSiteLayout({ children }: { children: ReactNode }) {
  return <div className="flex min-h-svh flex-col">
    <a href="#page-content" className="sr-only focus:not-sr-only focus:absolute focus:top-1 focus:left-1 focus:z-50 focus:rounded-md focus:bg-card focus:p-3">Skip to content</a>
    <PublicNavbar />
    <div id="page-content" tabIndex={-1} className="flex-1">{children}</div>
    <SiteFooter />
  </div>;
}
