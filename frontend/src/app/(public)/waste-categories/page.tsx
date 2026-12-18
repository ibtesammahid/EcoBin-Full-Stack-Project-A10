import { CategoryGallery } from "@/components/public/category-gallery.tsx";
import { PickupLink } from "@/components/public/pickup-link.tsx";
import { Reveal } from "@/components/public/reveal.tsx";
import { Container, PageHeading } from "@/components/shared/headings.tsx";

export const metadata = {
  title: "Waste categories | ECOBIN",
  description: "Browse active waste categories, accepted examples and collection prices.",
};

export default function WasteCategoriesPage() {
  return <main className="py-section">
    <Container className="space-y-10">
      <Reveal><PageHeading description="Explore the active collection catalog. Each card shows a description, accepted examples and the price per kilogram.">
        Waste categories
      </PageHeading></Reveal>
      <CategoryGallery searchable />
      <Reveal className="flex flex-col items-start gap-3 rounded-2xl border bg-card p-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-2xl leading-7">Only active categories are shown. Choose one when you arrange a pickup so the operator knows which materials to expect.</p>
        <PickupLink className="min-h-11 px-5" />
      </Reveal>
    </Container>
  </main>;
}
