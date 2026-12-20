import Link from "next/link";
import { ArrowRight, ClipboardCheck, Coins, Recycle, Truck } from "lucide-react";
import { CategoryGallery } from "@/components/public/category-gallery.tsx";
import { PickupLink } from "@/components/public/pickup-link.tsx";
import { Reveal } from "@/components/public/reveal.tsx";
import { Container, PageHeading, SectionHeading } from "@/components/shared/headings.tsx";
import { Button } from "@/components/ui/button";
import { processSteps } from "@/lib/public-catalog.ts";

const stepIcons = [ClipboardCheck, ClipboardCheck, Truck, Coins, Recycle];

export const metadata = {
  title: "Services | ECOBIN",
  description: "Explore ECOBIN collection, approval, pickup, payment and recycling services.",
};

export default function ServicesPage() {
  return <main className="py-section">
    <Container className="space-y-12">
      <Reveal><PageHeading description="One connected service covers the entire journey, from your first request to responsible recovery.">
        Our services
      </PageHeading></Reveal>

      <section className="space-y-6">
        <Reveal><SectionHeading description="Each stage is visible in your account so you always know what happens next.">The collection journey</SectionHeading></Reveal>
        <ol className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          {processSteps.map((step, index) => {
            const Icon = stepIcons[index];
            return <li key={step.title} className="h-full">
              <Reveal delay={index * 0.05} className="h-full">
                <article className="flex h-full flex-col gap-3 rounded-2xl border bg-card p-5 shadow-sm">
                  <span className="grid size-10 place-items-center rounded-xl bg-emerald-50 text-primary"><Icon aria-hidden="true" className="size-5" /></span>
                  <span className="text-xs font-bold uppercase tracking-wide text-primary">Step {index + 1}</span>
                  <h3 className="font-semibold text-heading">{step.title}</h3>
                  <p className="text-sm leading-7">{step.description}</p>
                </article>
              </Reveal>
            </li>;
          })}
        </ol>
      </section>

      <section className="space-y-6">
        <Reveal className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <SectionHeading description="These active categories are the service catalog—there is no separate service list.">
            Materials we collect
          </SectionHeading>
          <Button variant="outline" nativeButton={false} render={<Link href="/waste-categories" />}>Browse all categories <ArrowRight aria-hidden="true" /></Button>
        </Reveal>
        <CategoryGallery limit={6} />
      </section>

      <Reveal className="flex flex-col items-start gap-4 rounded-2xl bg-primary/5 p-8 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <h2 className="text-section font-bold text-heading">Ready to arrange a pickup?</h2>
          <p className="max-w-2xl leading-7">Select a category and an active service area, then follow the request through to recycling.</p>
        </div>
        <PickupLink className="min-h-11 px-6" />
      </Reveal>
    </Container>
  </main>;
}
