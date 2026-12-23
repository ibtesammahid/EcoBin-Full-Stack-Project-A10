import { StatusPage } from "@/components/shared/status-page";

export default function Unauthorized() {
  return <StatusPage title="Sign in to continue" href="/login" label="Log in">Sign in to open your ECOBIN workspace.</StatusPage>;
}
