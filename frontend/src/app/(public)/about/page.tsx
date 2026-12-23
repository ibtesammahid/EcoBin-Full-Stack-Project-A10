import Image from "next/image";
import Link from "next/link";
import { ArrowRight, HeartHandshake, Leaf, Recycle, ShieldCheck } from "lucide-react";
import { PickupLink } from "@/components/public/pickup-link.tsx";
import { Reveal } from "@/components/public/reveal.tsx";
import { Container, SectionHeading } from "@/components/shared/headings.tsx";
import { Button } from "@/components/ui/button";

const values = [
  {
    Icon: Recycle,
    title: "More materials recovered",
    description: "Every published category tells residents what can be collected and where it can go after pickup.",
  },
  {
    Icon: ShieldCheck,
    title: "Clearer accountability",
    description: "Requests, assignments and status changes stay visible so nobody has to guess what happens next.",
  },
  {
    Icon: HeartHandshake,
    title: "Stronger local habits",
    description: "Accessible guidance turns responsible disposal into a routine for households and communities.",
  },
];

export const metadata = {
  title: "About ECOBIN",
  description: "Learn about ECOBIN's mission to make responsible waste collection and recycling easier.",
};

export default function AboutPage() {
  return (
    <main>
      <section className="relative overflow-hidden border-b border-forest/20 bg-forest">
        <div className="absolute inset-0">
          <Image
            src="/images/about-hero.webp"
            alt="Waste management team working together outdoors"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
          />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-forest/85 via-forest/70 to-forest/45" />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-forest/60 via-transparent to-forest/20" />
        </div>

        <Container className="relative flex min-h-[22rem] items-end py-14 sm:min-h-[28rem] sm:py-20 lg:min-h-[34rem]">
          <Reveal className="max-w-3xl space-y-5">
            <p className="inline-flex w-fit items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-white/90 backdrop-blur-sm">
              <Leaf aria-hidden="true" className="size-4 text-accent" />
              About ECOBIN
            </p>
            <h1 className="font-heading text-page font-bold leading-[0.98] tracking-tight text-white">
              About ECOBIN
            </h1>
            <p className="max-w-2xl text-base leading-8 text-white/85 sm:text-lg">
              ECOBIN connects residents, collection operators and recycling centers in one clear workflow.
            </p>
          </Reveal>
        </Container>
      </section>

      <section className="border-b border-border/70 bg-background px-gutter py-section">
        <Container className="grid items-center gap-10 lg:grid-cols-2 lg:gap-14">
          <Reveal className="space-y-5">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">Our mission &amp; vision</p>
            <SectionHeading description="Make responsible disposal the easy choice">
              A clearer path from request to recycling
            </SectionHeading>
            <p className="max-w-xl text-base leading-8 text-body sm:text-lg">
              We believe that collecting waste should be simple to arrange, simple to follow and honest about where materials go. ECOBIN brings the whole journey into one place—from the first request to confirmed recycling.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <PickupLink className="min-h-11 px-5" />
              <Button
                variant="outline"
                nativeButton={false}
                render={<Link href="/services" />}
                className="min-h-11 border-primary/20 text-forest hover:bg-mint"
              >
                See how it works <ArrowRight aria-hidden="true" className="size-4" />
              </Button>
            </div>
          </Reveal>

          <Reveal delay={0.1} className="relative mx-auto w-full max-w-[34rem] lg:max-w-none">
            <div aria-hidden="true" className="absolute -inset-3 rounded-[2rem] bg-gradient-to-br from-primary/10 via-mint to-accent/15 blur-xl" />
            <div className="relative overflow-hidden rounded-[2rem] border border-border/70 bg-mint/30 shadow-[0_20px_50px_rgba(16,42,33,0.10)]">
              <div className="relative aspect-square min-h-[280px] sm:min-h-[360px]">
                <Image
                  src="/images/about-mission.webp"
                  alt="Hands holding a young plant in sunlight"
                  fill
                  sizes="(min-width: 1024px) 42vw, (min-width: 640px) 90vw, 100vw"
                  className="object-cover"
                />
              </div>
            </div>
          </Reveal>
        </Container>
      </section>

      <section className="border-b border-border/70 bg-mint/25 px-gutter py-section">
        <Container className="space-y-10">
          <Reveal className="max-w-2xl space-y-3">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">Our values</p>
            <SectionHeading description="The difference we aim to make in every community we serve.">
              Principles that guide the platform
            </SectionHeading>
          </Reveal>

          <div className="grid gap-5 md:grid-cols-3">
            {values.map(({ Icon, title, description }, index) => (
              <Reveal key={title} delay={index * 0.06} className="h-full">
                <article className="flex h-full flex-col rounded-2xl border border-border/80 bg-white p-6 shadow-sm shadow-black/[0.03] transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-[0_16px_36px_rgba(16,42,33,0.08)] sm:p-7">
                  <div className="grid size-12 place-items-center rounded-2xl bg-mint text-primary ring-1 ring-primary/10">
                    <Icon aria-hidden="true" className="size-6" />
                  </div>
                  <h3 className="mt-5 font-heading text-xl font-semibold text-heading">{title}</h3>
                  <p className="mt-3 text-sm leading-7 text-muted-foreground">{description}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      <section className="border-b border-border/70 bg-background px-gutter py-section">
        <Container className="grid gap-10 lg:grid-cols-[1fr_1fr] lg:gap-14">
          <Reveal className="space-y-4">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">Sustainability</p>
            <SectionHeading description="Responsible collection is only useful when materials are handled with care.">
              Built around responsible recovery
            </SectionHeading>
            <p className="max-w-xl leading-8 text-body">
              ECOBIN brings the whole journey into one place—from the first request to confirmed recycling. By making accepted materials, collection steps, and outcomes easier to follow, the platform supports everyday habits that keep useful materials moving toward recovery.
            </p>
          </Reveal>

          <Reveal delay={0.08} className="rounded-3xl border border-border/80 bg-white p-7 shadow-sm shadow-black/[0.03] sm:p-8">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">Platform information</p>
            <h3 className="mt-3 font-heading text-2xl font-semibold tracking-tight text-heading">How we work together</h3>
            <p className="mt-4 leading-8 text-muted-foreground">
              Residents, operators and recycling partners each have a clear role. Residents choose from published categories and active areas. Operators review and carry out collections, record final weights and note recycling outcomes. The service keeps those steps connected so information is not lost along the way.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button variant="outline" nativeButton={false} render={<Link href="/services" />} className="border-primary/20 text-forest hover:bg-mint">
                See the full journey
              </Button>
              <PickupLink />
            </div>
          </Reveal>
        </Container>
      </section>
    </main>
  );
}
