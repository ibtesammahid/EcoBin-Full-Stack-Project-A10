import { StatusPage } from "@/components/shared/status-page";

export default function Forbidden() {
  return <StatusPage title="Access denied">Your account does not have access to this workspace.</StatusPage>;
}
