"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import { Recycle } from "lucide-react";
import { EmptyState } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PickupLink } from "@/components/public/pickup-link.tsx";
import { Reveal } from "@/components/public/reveal.tsx";
import { formatPrice, type PublicCategory } from "@/lib/public-catalog.ts";
import { useActiveCategories } from "@/lib/use-public-catalog.ts";

function CategoryImage({ category, className }: { category: PublicCategory; className?: string }) {
  if (!category.image) {
    return <span className={`grid place-items-center bg-emerald-50 text-primary ${className ?? ""}`} aria-hidden="true">
      <Recycle className="size-10" />
    </span>;
  }
  return <Image
    src={category.image}
    alt={`${category.name} material category`}
    fill
    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
    className={`object-cover ${className ?? ""}`}
  />;
}

function CategoryCard({ category, delay }: { category: PublicCategory; delay: number }) {
  const [open, setOpen] = useState(false);
  return <Reveal delay={delay}>
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border bg-card shadow-sm">
      <div className="relative aspect-card w-full overflow-hidden bg-muted">
        <CategoryImage category={category} />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-6">
        <h3 className="text-xl font-semibold text-heading">{category.name}</h3>
        <p className="line-clamp-3 text-sm leading-7">{category.description}</p>
        <p className="text-sm font-semibold text-primary">{formatPrice(category.pricePerKg)}</p>
        <div className="mt-auto flex flex-wrap gap-2 pt-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)} aria-label={`Learn more about ${category.name}`}>
            Learn more
          </Button>
          <PickupLink variant="default" className="min-h-9 px-4 py-2 text-sm">Request pickup</PickupLink>
        </div>
      </div>
    </article>

    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
        <div className="relative mb-4 aspect-banner w-full overflow-hidden rounded-xl bg-muted">
          <CategoryImage category={category} />
        </div>
        <DialogHeader>
          <DialogTitle>{category.name}</DialogTitle>
          <DialogDescription>{formatPrice(category.pricePerKg)}</DialogDescription>
        </DialogHeader>
        <p className="leading-7">{category.description}</p>
        <section className="space-y-2">
          <h4 className="font-semibold text-heading">Accepted examples</h4>
          {category.examples.length ? <ul className="flex flex-wrap gap-2">
            {category.examples.map((example, index) => <li key={`${example}-${index}`} className="rounded-full bg-muted px-3 py-1 text-sm">{example}</li>)}
          </ul> : <p className="text-sm text-muted-foreground">No example items are listed for this category.</p>}
        </section>
        <div className="flex justify-end pt-2">
          <PickupLink className="min-h-10 px-4 py-2 text-sm">Pick up this material</PickupLink>
        </div>
      </DialogContent>
    </Dialog>
  </Reveal>;
}

export function CategoryGallery({ limit, searchable = false }: { limit?: number; searchable?: boolean }) {
  const { categories, loading, error, reload } = useActiveCategories();
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setQuery(searchInput.trim().toLowerCase());
  }

  if (loading) return <div className="card-grid" role="status" aria-label="Loading categories">
    {[0, 1, 2].map(value => <div key={value} className="h-80 animate-pulse rounded-2xl border bg-muted/50" />)}
    <span className="sr-only">Loading categories…</span>
  </div>;

  if (error) return <EmptyState
    title="Categories are unavailable"
    description={error}
    action={<Button type="button" variant="outline" onClick={reload}>Try again</Button>}
  />;

  const filtered = categories?.filter(category =>
    !query || [category.name, category.description, ...category.examples].join(" ").toLowerCase().includes(query),
  ).slice(0, limit) ?? [];

  if (!filtered.length) return <EmptyState
    title={query ? "No categories match your search" : "No active categories yet"}
    description={query ? "Try a different material or clear the search." : "Check back soon as materials are added to the collection service."}
    action={query ? <Button type="button" variant="outline" onClick={() => { setQuery(""); setSearchInput(""); }}>Clear search</Button> : undefined}
  />;

  return <div className="space-y-6">
    {searchable && <form onSubmit={search} className="mx-auto flex max-w-xl flex-col gap-2 sm:flex-row sm:items-end">
      <div className="flex-1 space-y-2">
        <Label htmlFor="category-search">Find a material</Label>
        <Input id="category-search" value={searchInput} maxLength={100} onChange={event => setSearchInput(event.target.value)} placeholder="Search names, descriptions or examples" />
      </div>
      <Button type="submit" variant="outline">Search</Button>
    </form>}
    <div className="card-grid">{filtered.map((category, index) => <CategoryCard key={category.id} category={category} delay={Math.min(index, 5) * 0.06} />)}</div>
  </div>;
}
