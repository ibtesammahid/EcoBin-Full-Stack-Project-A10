"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowRight, Recycle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PickupLink } from "@/components/public/pickup-link.tsx";
import { formatPrice, type PublicCategory } from "@/lib/public-catalog.ts";
import { cn } from "@/lib/utils";

function CategoryImage({ category, className, sizes }: { category: PublicCategory; className?: string; sizes: string }) {
  if (!category.image) {
    return (
      <span className={cn("grid h-full w-full place-items-center bg-mint text-primary", className)} aria-hidden="true">
        <span className="grid size-16 place-items-center rounded-2xl bg-white/80 ring-1 ring-primary/10">
          <Recycle className="size-8" />
        </span>
      </span>
    );
  }
  return (
    <Image
      src={category.image}
      alt={`${category.name} material category`}
      fill
      sizes={sizes}
      className={cn("object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]", className)}
    />
  );
}

export function CategoryCard({ category }: { category: PublicCategory }) {
  const [open, setOpen] = useState(false);
  const hasPrice = typeof category.pricePerKg === "number" && Number.isFinite(category.pricePerKg);

  return (
    <>
      <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm shadow-black/[0.03] transition-[box-shadow,transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-[0_16px_36px_rgba(16,42,33,0.08)]">
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-mint/40">
          <CategoryImage category={category} sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 25vw" />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-forest/10 via-transparent to-transparent opacity-80" />
        </div>

        <div className="flex flex-1 flex-col gap-3 p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-heading text-[length:var(--text-card-title)] font-semibold leading-snug text-heading">{category.name}</h3>
            {hasPrice && (
              <span className="inline-flex shrink-0 items-center rounded-full border border-primary/10 bg-mint px-2.5 py-1 text-xs font-semibold text-forest">
                {formatPrice(category.pricePerKg)}
              </span>
            )}
          </div>

          <p className="line-clamp-3 text-sm leading-7 text-muted-foreground">{category.description}</p>

          <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setOpen(true)}
              aria-label={`Learn more about ${category.name}`}
              className="group/cta -ml-2 px-2 text-primary hover:bg-mint hover:text-forest"
            >
              Learn more
              <ArrowRight aria-hidden="true" className="size-4 transition-transform duration-200 group-hover/cta:translate-x-0.5" />
            </Button>
            <PickupLink variant="outline" className="min-h-9 px-3.5 text-sm">
              Request pickup
            </PickupLink>
          </div>
        </div>
      </article>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
          <div className="relative mb-4 aspect-[16/9] w-full overflow-hidden rounded-2xl bg-mint/40 ring-1 ring-border/70">
            <CategoryImage category={category} sizes="(max-width: 768px) 100vw, 42rem" className="group-hover:scale-100" />
          </div>
          <DialogHeader>
            <DialogTitle className="font-heading text-2xl text-heading">{category.name}</DialogTitle>
            <DialogDescription className="text-primary font-semibold">
              {hasPrice ? formatPrice(category.pricePerKg) : "Price available on request"}
            </DialogDescription>
          </DialogHeader>
          <p className="leading-7 text-body">{category.description}</p>
          <section className="space-y-2">
            <h4 className="font-semibold text-heading">Accepted examples</h4>
            {category.examples.length ? (
              <ul className="flex flex-wrap gap-2">
                {category.examples.map((example, index) => (
                  <li key={`${example}-${index}`} className="rounded-full border border-primary/10 bg-mint px-3 py-1 text-sm text-forest">
                    {example}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No example items are listed for this category.</p>
            )}
          </section>
          <div className="flex justify-end pt-2">
            <PickupLink className="min-h-10 px-4">Pick up this material</PickupLink>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function CategoryCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="aspect-[4/3] animate-pulse bg-muted/70" />
      <div className="space-y-3 p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="h-6 w-2/3 animate-pulse rounded-md bg-muted/80" />
          <div className="h-6 w-16 animate-pulse rounded-full bg-mint" />
        </div>
        <div className="space-y-2">
          <div className="h-4 w-full animate-pulse rounded bg-muted/70" />
          <div className="h-4 w-11/12 animate-pulse rounded bg-muted/70" />
          <div className="h-4 w-4/5 animate-pulse rounded bg-muted/70" />
        </div>
        <div className="pt-3">
          <div className="h-8 w-28 animate-pulse rounded-md bg-muted/70" />
        </div>
      </div>
    </div>
  );
}
