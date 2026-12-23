"use client";

import { useState } from "react";
import { MapPin, Search, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmptyState, ErrorMessage } from "@/components/shared/feedback";
import { Reveal } from "@/components/public/reveal.tsx";
import { useActiveAreas } from "@/lib/use-public-catalog.ts";

export function ActiveAreas() {
  const { areas, total, loading, error, reload } = useActiveAreas();
  const [query, setQuery] = useState("");

  if (loading) {
    return (
      <div className="space-y-4" role="status" aria-live="polite" aria-label="Loading service areas">
        <div className="h-11 w-full max-w-sm animate-pulse rounded-xl bg-muted/70" />
        <div className="grid gap-3 sm:grid-cols-2">
          {[0, 1, 2, 3].map((value) => (
            <div key={value} className="h-[76px] animate-pulse rounded-2xl border border-border bg-muted/40" />
          ))}
        </div>
        <span className="sr-only">Loading service areas...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-dashed border-destructive/25 bg-destructive/[0.03] p-6">
        <ErrorMessage>{error}</ErrorMessage>
        <Button type="button" variant="outline" size="sm" onClick={reload} className="mt-4">
          Try again
        </Button>
      </div>
    );
  }

  if (!areas?.length) {
    return (
      <EmptyState
        title="No active areas yet"
        description="Pickup locations will appear here when service areas are published by the operations team."
      />
    );
  }

  const normalized = query.trim().toLowerCase();
  const filtered = normalized
    ? areas.filter((area) => `${area.name} ${area.city} ${area.description}`.toLowerCase().includes(normalized))
    : areas;
  const hasPartialLoadedList = typeof total === "number" && total > areas.length;

  return (
    <Reveal className="space-y-4">
      <div className="space-y-2">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="w-full max-w-sm space-y-2">
            <Label htmlFor="service-area-search">Find an area</Label>
            <div className="relative">
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="service-area-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by area or city"
                autoComplete="off"
                className="pl-9"
                maxLength={80}
              />
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            {normalized
              ? `${filtered.length} match${filtered.length === 1 ? "" : "es"}`
              : `${areas.length} active area${areas.length === 1 ? "" : "s"}${typeof total === "number" ? ` of ${total}` : ""}`}
          </p>
        </div>
        <p className="text-xs leading-5 text-muted-foreground">
          {hasPartialLoadedList
            ? "Search checks the active areas loaded on this page. Pickup availability follows the published active areas list."
            : "Pickup availability follows the published active areas list."}
        </p>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-mint/20 p-6 text-center">
          <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-white text-primary ring-1 ring-primary/10">
            <SearchX aria-hidden="true" className="size-5" />
          </div>
          <p className="mt-4 font-semibold text-heading">No matching service areas</p>
          <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted-foreground">
            No loaded active areas match “{query.trim()}”. Try a different area or city name.
          </p>
          <Button type="button" variant="outline" size="sm" onClick={() => setQuery("")} className="mt-4">
            Clear search
          </Button>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {filtered.map((area) => (
            <li key={area.id} className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm shadow-black/[0.02]">
              <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl bg-mint text-primary ring-1 ring-primary/10">
                <MapPin aria-hidden="true" className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block font-semibold text-heading">{area.name}</span>
                <span className="block text-sm text-muted-foreground">{area.city || "City/district not listed"}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Reveal>
  );
}
