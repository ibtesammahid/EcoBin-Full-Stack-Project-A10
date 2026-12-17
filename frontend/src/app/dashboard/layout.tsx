import type { ReactNode } from "react";
import { DashboardGuard } from "@/components/account/dashboard-guard";

export default function CustomerDashboardLayout({ children }: { children: ReactNode }) {
  return <DashboardGuard role="CUSTOMER">{children}</DashboardGuard>;
}
