"use client";

import { MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorMessage } from "@/components/shared/feedback";
import { Reveal } from "@/components/public/reveal.tsx";
import { useActiveAreas } from "@/lib/use-public-catalog.ts";

export function ActiveAreas() {
  const { areas, loading, error, reload } = useActiveAreas();
  if (loading) return <p className="text-sm text-muted-foreground" role="status">Loading service areas…</p>;
  if (error) return <div className="space-y-3">
    <ErrorMessage>{error}</ErrorMessage>
    <Button type="button" variant="outline" size="sm" onClick={reload}>Try again</Button>
  </div>;
  if (!areas?.length) return <EmptyState title="No active areas yet" description="Pickup locations will appear here when service areas are published." />;
  return <Reveal>
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {areas.map(area => <li key={area.id} className="flex items-start gap-3 rounded-xl border bg-card p-4">
        <MapPin aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
        <span><span className="block font-semibold text-heading">{area.name}</span>
          <span className="block text-sm text-muted-foreground">{area.city || "Service area"}</span></span>
      </li>)}
    </ul>
  </Reveal>;
}
