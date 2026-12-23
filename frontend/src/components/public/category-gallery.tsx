"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, PackageSearch, RefreshCw, SearchX, SlidersHorizontal } from "lucide-react";
import { CategoryCard, CategoryCardSkeleton } from "@/components/public/category-card.tsx";
import { Reveal } from "@/components/public/reveal.tsx";
import { Container, SectionHeading } from "@/components/shared/headings.tsx";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useActiveCategories } from "@/lib/use-public-catalog.ts";

type CategoryGalleryProps = {
  limit?: number;
  searchable?: boolean;
  showHeader?: boolean;
};

const PAGE_SIZE = 8;

type SortValue = "name-asc" | "name-desc" | "price-asc" | "price-desc";

const sortOptions: { value: SortValue; label: string }[] = [
  { value: "name-asc", label: "Name (A–Z)" },
  { value: "name-desc", label: "Name (Z–A)" },
  { value: "price-asc", label: "Price (low to high)" },
  { value: "price-desc", label: "Price (high to low)" },
];

export function CategoryGallery({ limit, searchable = false, showHeader = false }: CategoryGalleryProps) {
  const { categories, loading, error, reload } = useActiveCategories();
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortValue>("name-asc");
  const [page, setPage] = useState(1);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setQuery(searchInput.trim().toLowerCase());
    setPage(1);
  }

  function clearSearch() {
    setQuery("");
    setSearchInput("");
    setPage(1);
  }

  const filtered = useMemo(() => {
    const base =
      categories
        ?.filter(
          (category) =>
            !query || [category.name, category.description, ...category.examples].join(" ").toLowerCase().includes(query)
        ) ?? [];

    const sorted = [...base].sort((a, b) => {
      switch (sort) {
        case "name-desc":
          return b.name.localeCompare(a.name);
        case "price-asc":
          return a.pricePerKg - b.pricePerKg || a.name.localeCompare(b.name);
        case "price-desc":
          return b.pricePerKg - a.pricePerKg || a.name.localeCompare(b.name);
        case "name-asc":
        default:
          return a.name.localeCompare(b.name);
      }
    });

    return sorted;
  }, [categories, query, sort]);

  const paginatedMode = !limit && !showHeader;
  const totalPages = paginatedMode ? Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)) : 1;
  const safePage = Math.min(page, totalPages);
  const visible = paginatedMode
    ? filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
    : filtered.slice(0, limit);

  const showEmpty = !loading && !error && filtered.length === 0;
  const showGrid = !loading && !error && visible.length > 0;

  return (
    <section className={showHeader ? "border-b border-border/70 bg-background" : undefined} aria-labelledby={showHeader ? "materials-heading" : undefined}>
      <Container className={showHeader ? "py-section" : "py-section"}>
        <div className="space-y-8">
          {showHeader && (
            <Reveal className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-3">
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">Materials we collect</p>
                <SectionHeading
                  id="materials-heading"
                  description="Explore the active categories available for pickup, with clear pricing and accepted material examples."
                >
                  What you can recycle with ECOBIN
                </SectionHeading>
              </div>
              <Button
                variant="outline"
                nativeButton={false}
                render={<Link href="/waste-categories" />}
                className="w-full justify-center border-primary/20 text-forest hover:bg-mint sm:w-auto"
              >
                View all categories <ArrowRight aria-hidden="true" className="size-4" />
              </Button>
            </Reveal>
          )}

          {!showHeader && (
            <Reveal className="space-y-3">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">Browse categories</p>
              <SectionHeading description="Search active materials, compare price per kilogram, and open a category for accepted examples before requesting pickup.">
                Find the right category
              </SectionHeading>
            </Reveal>
          )}

          {searchable && (
            <Reveal>
              <form onSubmit={search} className="rounded-2xl border border-border bg-card p-4 shadow-sm shadow-black/[0.02] sm:p-5">
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_14rem_auto] lg:items-end">
                  <div className="space-y-2">
                    <Label htmlFor="category-search">Find a material</Label>
                    <Input
                      id="category-search"
                      value={searchInput}
                      maxLength={100}
                      onChange={(event) => setSearchInput(event.target.value)}
                      placeholder="Search names, descriptions or examples"
                      autoComplete="off"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="category-sort">Sort by</Label>
                    <Select value={sort} onValueChange={(value) => { if (value) { setSort(value as SortValue); setPage(1); } }}>
                      <SelectTrigger id="category-sort" className="w-full">
                        <SlidersHorizontal aria-hidden="true" className="size-4 text-muted-foreground" />
                        <SelectValue placeholder="Sort categories" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {sortOptions.map((option) => (
                            <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex gap-2">
                    <Button type="submit" variant="outline" className="flex-1 sm:min-w-28">Search</Button>
                    {(query || searchInput) && (
                      <Button type="button" variant="ghost" onClick={clearSearch} className="flex-1 sm:flex-none">
                        Clear
                      </Button>
                    )}
                  </div>
                </div>
                <p className="mt-3 text-xs leading-5 text-muted-foreground">
                  Showing active categories only. {query ? `Filtering loaded results for “${query}”.` : "Use search to filter by name, description, or example."}
                </p>
              </form>
            </Reveal>
          )}

          {loading && (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4" role="status" aria-live="polite" aria-label="Loading categories">
              {Array.from({ length: limit ?? (paginatedMode ? 8 : 4) }).map((_, index) => (
                <CategoryCardSkeleton key={index} />
              ))}
              <span className="sr-only">Loading categories...</span>
            </div>
          )}

          {!loading && error && (
            <div className="rounded-2xl border border-dashed border-destructive/25 bg-destructive/[0.03] p-8 text-center sm:p-10">
              <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-white text-destructive ring-1 ring-destructive/10">
                <RefreshCw aria-hidden="true" className="size-6" />
              </div>
              <h3 className="mt-5 font-heading text-xl font-semibold text-heading">Categories are unavailable</h3>
              <p className="mx-auto mt-2 max-w-xl text-sm leading-7 text-muted-foreground">{error}</p>
              <Button type="button" variant="outline" onClick={reload} className="mt-5">
                Try again
              </Button>
            </div>
          )}

          {showEmpty && (
            <div className="rounded-2xl border border-dashed border-border bg-mint/20 p-8 text-center sm:p-10">
              <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-white text-primary ring-1 ring-primary/10">
                {query ? <SearchX aria-hidden="true" className="size-6" /> : <PackageSearch aria-hidden="true" className="size-6" />}
              </div>
              <h3 className="mt-5 font-heading text-xl font-semibold text-heading">
                {query ? "No categories match your search" : "No active categories yet"}
              </h3>
              <p className="mx-auto mt-2 max-w-xl text-sm leading-7 text-muted-foreground">
                {query
                  ? "Try a different material name, description keyword, or example."
                  : "Active material categories will appear here when they are available for pickup."}
              </p>
              {query && (
                <Button type="button" variant="outline" onClick={clearSearch} className="mt-5">
                  Clear search
                </Button>
              )}
            </div>
          )}

          {showGrid && (
            <>
              {paginatedMode && (
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-muted-foreground" aria-live="polite">
                    Showing {(safePage - 1) * PAGE_SIZE + 1}-{Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} active {filtered.length === 1 ? "category" : "categories"}
                  </p>
                  {query && <p className="text-sm text-muted-foreground">Search: <span className="font-medium text-heading">{query}</span></p>}
                </div>
              )}

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
                {visible.map((category, index) => (
                  <Reveal key={category.id} delay={Math.min(index, 5) * 0.05} className="h-full">
                    <CategoryCard category={category} />
                  </Reveal>
                ))}
              </div>

              {paginatedMode && totalPages > 1 && (
                <nav aria-label="Category pagination" className="flex flex-col gap-3 border-t border-border/70 pt-6 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-muted-foreground">Page {safePage} of {totalPages}</p>
                  <div className="flex items-center gap-2">
                    <Button type="button" variant="outline" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={safePage === 1}>
                      Previous
                    </Button>
                    <Button type="button" variant="outline" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={safePage === totalPages}>
                      Next
                    </Button>
                  </div>
                </nav>
              )}
            </>
          )}
        </div>
      </Container>
    </section>
  );
}
