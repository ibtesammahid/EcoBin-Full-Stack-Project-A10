import { StatusPage } from "@/components/shared/status-page";

export default function Forbidden() {
  return <StatusPage title="Access denied" label="Back to home">Your account does not have permission to open this workspace.</StatusPage>;
}
