import { DashboardSection } from "@/components/dashboard/dashboard-section";

export default function OperatorRequestsPage() {
  return <DashboardSection title="Assigned requests" description="Review collection requests assigned to your operator account." emptyMessage="No requests are assigned to you yet." />;
}
