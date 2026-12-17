import { Suspense } from "react";
import { AccountPanel } from "@/components/account/account-panel";

export default function Page() {
  return <Suspense fallback={<p role="status">Loading account…</p>}><AccountPanel mode="register" /></Suspense>;
}
