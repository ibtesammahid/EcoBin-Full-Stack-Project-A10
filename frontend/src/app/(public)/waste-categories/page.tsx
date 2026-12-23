import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { CategoryGallery } from "@/components/public/category-gallery.tsx";
import { PickupLink } from "@/components/public/pickup-link.tsx";
import { Reveal } from "@/components/public/reveal.tsx";
import { Container } from "@/components/shared/headings.tsx";

export const metadata = {
  title: "Waste categories | ECOBIN",
  description: "Browse active waste categories, accepted examples and collection prices.",
};

export default function WasteCategoriesPage() {
  return (
    <main>
      <section className="relative overflow-hidden border-b border-forest/20 bg-forest">
        <div className="absolute inset-0">
          <Image
            src="/images/categories-hero.webp"
            alt="Organized recycling bins for different waste materials"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
          />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-forest/88 via-forest/72 to-forest/45" />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-forest/55 via-transparent to-forest/15" />
        </div>

        <Container className="relative flex min-h-[20rem] items-end py-14 sm:min-h-[26rem] sm:py-20 lg:min-h-[30rem]">
          <Reveal className="max-w-3xl space-y-5">
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-white/75">
              <Link href="/" className="rounded-sm transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-forest">
                Home
              </Link>
              <ChevronRight aria-hidden="true" className="size-4 text-white/50" />
              <span aria-current="page" className="font-medium text-white">Waste categories</span>
            </nav>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-accent/90">Collection catalog</p>
            <h1 className="font-heading text-page font-bold leading-[0.98] tracking-tight text-white">
              Waste categories
            </h1>
            <p className="max-w-2xl text-base leading-8 text-white/85 sm:text-lg">
              Explore the active collection catalog. Each category shows accepted examples and the price per kilogram.
            </p>
          </Reveal>
        </Container>
      </section>

      <div className="bg-[linear-gradient(180deg,#F8FAF8_0%,#FFFFFF_100%)]">
        <CategoryGallery searchable />
      </div>

      <section className="border-t border-border/70 bg-mint/20 px-gutter py-section">
        <Container>
          <Reveal className="flex flex-col items-start gap-4 rounded-2xl border border-border/80 bg-white p-6 shadow-sm shadow-black/[0.02] sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div className="space-y-2">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">Ready to schedule?</p>
              <p className="max-w-2xl text-base leading-7 text-muted-foreground">
                Only active categories are shown. Choose one when you arrange a pickup so the operator knows which materials to expect.
              </p>
            </div>
            <PickupLink className="min-h-11 px-6 shadow-sm shadow-primary/10" />
          </Reveal>
        </Container>
      </section>
    </main>
  );
}
