import type { ReactNode } from "react";
import { DashboardGuard } from "@/components/account/dashboard-guard";
import { WasteChat } from "@/components/dashboard/waste-chat";

export default function CustomerDashboardLayout({ children }: { children: ReactNode }) {
  return <DashboardGuard role="CUSTOMER">{children}<WasteChat /></DashboardGuard>;
}
