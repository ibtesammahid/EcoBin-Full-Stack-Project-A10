"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { pickupHref } from "@/lib/public-catalog.ts";

export function PickupLink({ children = "Request pickup", variant = "default", className }: {
  children?: React.ReactNode;
  variant?: "default" | "outline";
  className?: string;
}) {
  const { data, isPending } = authClient.useSession();
  if (isPending) {
    return <span className="inline-flex min-h-11 items-center rounded-xl border px-5 py-3 text-sm text-muted-foreground" role="status">
      Checking account…
    </span>;
  }
  return <Button variant={variant} className={className} nativeButton={false} render={<Link href={pickupHref(data?.user?.role)} />}>
    {children}
  </Button>;
}
