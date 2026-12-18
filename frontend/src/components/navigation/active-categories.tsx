"use client";

import { Button } from "@/components/ui/button";
import { useActiveCategories } from "@/lib/use-public-catalog.ts";

export function ActiveCategories() {
  const { categories, loading, error, reload } = useActiveCategories(12);
  if (loading) return <p className="text-sm text-muted-foreground" role="status">Loading categories…</p>;
  if (error) return <div className="space-y-2">
    <p className="text-sm text-muted-foreground" role="alert">Categories are unavailable right now.</p>
    <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={reload}>Try again</Button>
  </div>;
  if (!categories?.length) return <p className="text-sm text-muted-foreground">No active categories are available yet.</p>;
  return <ul className="space-y-2 text-sm">{categories.map(category => <li key={category.id}>{category.name}</li>)}</ul>;
}
