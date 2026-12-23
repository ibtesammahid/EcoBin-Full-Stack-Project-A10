"use client";

import { StatusPage } from "@/components/shared/status-page";
import { Button } from "@/components/ui/button";

export default function PageError({ retry }: { retry: () => void }) {
  return <StatusPage title="This page couldn't load" action={<Button onClick={retry} className="min-h-11 rounded-xl">Try again</Button>}>
    ECOBIN ran into a server error. Please try loading the page again.
  </StatusPage>;
}
