import Link from "next/link";
import { Logo } from "@/components/shared/logo";
import type { ReactNode } from "react";

export function StatusPage({ title, children, href = "/", label = "Back to ECOBIN", action }: {
  title: string; children: ReactNode; href?: string; label?: string; action?: ReactNode;
}) {
  return <main className="mx-auto grid min-h-svh max-w-lg content-center gap-5 px-gutter py-10">
    <Logo /><h1 className="text-page font-bold">{title}</h1>
    <p>{children}</p><div className="flex flex-wrap items-center gap-4">{action}
      <Link className="font-semibold text-primary underline" href={href}>{label}</Link>
    </div>
  </main>;
}
