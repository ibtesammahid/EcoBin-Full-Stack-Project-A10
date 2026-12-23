import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";
import { CategoryGallery } from "@/components/public/category-gallery.tsx";
import { PickupLink } from "@/components/public/pickup-link.tsx";
import { ProcessTimeline } from "@/components/public/process-timeline.tsx";
import { Reveal } from "@/components/public/reveal.tsx";
import { Container, SectionHeading } from "@/components/shared/headings.tsx";
import { Button } from "@/components/ui/button";

export const metadata = {
  title: "Services | ECOBIN",
  description: "Explore ECOBIN collection, approval, pickup, payment and recycling services.",
};

export default function ServicesPage() {
  return (
    <main>
      <section className="relative overflow-hidden border-b border-forest/20 bg-forest">
        <div className="absolute inset-0">
          <Image
            src="/images/services-hero.webp"
            alt="Waste collection truck and workers handling recyclable materials"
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
              <span aria-current="page" className="font-medium text-white">Services</span>
            </nav>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-accent/90">Our services</p>
            <h1 className="font-heading text-page font-bold leading-[0.98] tracking-tight text-white">
              Collection services built for clarity
            </h1>
            <p className="max-w-2xl text-base leading-8 text-white/85 sm:text-lg">
              One connected service covers the entire journey, from your first request to responsible recovery.
            </p>
          </Reveal>
        </Container>
      </section>

      <section className="border-b border-border/70 bg-background px-gutter py-section">
        <Container className="space-y-10">
          <Reveal className="max-w-2xl space-y-3">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">How it works</p>
            <SectionHeading description="Each stage is visible in your account so you always know what happens next.">
              The collection journey
            </SectionHeading>
          </Reveal>
          <ProcessTimeline />
        </Container>
      </section>

      <section className="border-b border-border/70 bg-mint/25">
        <CategoryGallery limit={6} />
        <Container className="pb-section -mt-2">
          <Reveal className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-white/90 p-5 shadow-sm shadow-black/[0.02] sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <p className="max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
              These active categories are the service catalog—choose a material to understand pricing and examples before requesting pickup.
            </p>
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href="/waste-categories" />}
              className="w-full justify-center border-primary/20 text-forest hover:bg-mint sm:w-auto"
            >
              Browse all categories <ArrowRight aria-hidden="true" className="size-4" />
            </Button>
          </Reveal>
        </Container>
      </section>

      <section className="px-gutter py-section">
        <Container>
          <Reveal className="flex flex-col items-start gap-5 rounded-[2rem] border border-primary/10 bg-[linear-gradient(135deg,#ECFDF5_0%,#F8FAF8_55%,#FFFFFF_100%)] p-8 shadow-sm shadow-black/[0.02] sm:flex-row sm:items-center sm:justify-between sm:p-10">
            <div className="max-w-2xl space-y-3">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">Ready to start?</p>
              <h2 className="font-heading text-section font-semibold tracking-tight text-heading">Ready to arrange a pickup?</h2>
              <p className="text-base leading-7 text-muted-foreground">
                Select a category and an active service area, then follow the request through to recycling.
              </p>
            </div>
            <PickupLink className="min-h-12 px-6 shadow-md shadow-primary/15" />
          </Reveal>
        </Container>
      </section>
    </main>
  );
}
