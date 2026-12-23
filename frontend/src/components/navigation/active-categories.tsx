"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useActiveCategories } from "@/lib/use-public-catalog.ts";

export function ActiveCategories() {
  const { categories, loading, error, reload } = useActiveCategories(12);

  if (loading) {
    return <p className="text-sm text-white/65" role="status" aria-live="polite">Loading categories...</p>;
  }

  if (error) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-white/70" role="alert">Categories are unavailable right now.</p>
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto p-0 text-accent underline-offset-4 hover:text-accent/80"
          onClick={reload}
        >
          Try again
        </Button>
      </div>
    );
  }

  if (!categories?.length) {
    return <p className="text-sm text-white/65">No active categories are available yet.</p>;
  }

  return (
    <ul className="space-y-2.5 text-sm">
      {categories.map((category) => (
        <li key={category.id}>
          <Link
            href="/waste-categories"
            className="inline-flex rounded-sm text-white/75 transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-forest"
          >
            {category.name}
          </Link>
        </li>
      ))}
    </ul>
  );
}
