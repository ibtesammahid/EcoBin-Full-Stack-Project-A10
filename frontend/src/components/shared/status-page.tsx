import Link from "next/link";
import { Logo } from "@/components/shared/logo";
import type { ReactNode } from "react";

export function StatusPage({ title, children, href = "/", label = "Back to ECOBIN", action }: {
  title: string; children: ReactNode; href?: string; label?: string; action?: ReactNode;
}) {
  return <main className="min-h-svh bg-background px-gutter py-10 sm:py-16">
    <div className="mx-auto grid min-h-[calc(100svh-5rem)] max-w-lg content-center gap-6">
      <Logo />
      <div className="rounded-2xl border border-border/80 bg-card p-6 shadow-sm shadow-black/[0.03] sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">ECOBIN</p>
        <h1 className="mt-3 font-heading text-section font-bold tracking-tight text-heading">{title}</h1>
        <p className="mt-3 text-sm leading-7 text-muted-foreground sm:text-base">{children}</p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {action}
          <Link className="inline-flex min-h-11 items-center rounded-xl px-1 font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" href={href}>{label}</Link>
        </div>
      </div>
    </div>
  </main>;
}
