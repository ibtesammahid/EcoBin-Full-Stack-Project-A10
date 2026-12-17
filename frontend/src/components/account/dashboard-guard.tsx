import { Suspense, type ReactNode } from "react";
import { requireDashboardRole } from "@/lib/dashboard-access";
import type { DashboardRole } from "@/lib/dashboard-path";

export function DashboardGuard({ role, children }: { role: DashboardRole; children: ReactNode }) {
  return <Suspense fallback={<p className="p-6" role="status">Checking your session…</p>}>
    <AuthorizedDashboard role={role}>{children}</AuthorizedDashboard>
  </Suspense>;
}

async function AuthorizedDashboard({ role, children }: { role: DashboardRole; children: ReactNode }) {
  await requireDashboardRole(role);
  return children;
}
