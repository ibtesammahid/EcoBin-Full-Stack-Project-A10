import type { ReactNode } from "react";
import { DashboardGuard } from "@/components/account/dashboard-guard";

export default function AdminDashboardLayout({ children }: { children: ReactNode }) {
  return <DashboardGuard role="ADMIN">{children}</DashboardGuard>;
}
