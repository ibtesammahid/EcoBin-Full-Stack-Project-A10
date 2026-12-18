import { Suspense, type ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { requireDashboardRole } from "@/lib/dashboard-access";
import type { DashboardRole } from "@/lib/dashboard-path";

export function DashboardGuard({ role, children }: { role: DashboardRole; children: ReactNode }) {
  return <Suspense fallback={<p className="p-6" role="status">Checking your session…</p>}>
    <AuthorizedDashboard role={role}>{children}</AuthorizedDashboard>
  </Suspense>;
}

async function AuthorizedDashboard({ role, children }: { role: DashboardRole; children: ReactNode }) {
  const user = await requireDashboardRole(role);
  return <DashboardShell role={role} name={user.name} email={user.email} image={user.image}>{children}</DashboardShell>;
}
