import type { ReactNode } from "react";
import { DashboardGuard } from "@/components/account/dashboard-guard";

export default function OperatorDashboardLayout({ children }: { children: ReactNode }) {
  return <DashboardGuard role="OPERATOR">{children}</DashboardGuard>;
}
