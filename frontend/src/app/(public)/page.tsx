import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight, BookOpen, CheckCircle2, ClipboardList, Coins, Leaf,
  ListChecks, Package, Recycle, ShieldCheck, Truck,
} from "lucide-react";
import { ActiveAreas } from "@/components/public/active-areas.tsx";
import { CategoryGallery } from "@/components/public/category-gallery.tsx";
import { EnvironmentalImpact } from "@/components/public/environmental-impact.tsx";
import { PickupLink } from "@/components/public/pickup-link.tsx";
import { ProcessTimeline } from "@/components/public/process-timeline.tsx";
import { PublicFaq } from "@/components/public/public-faq.tsx";
import { Reveal } from "@/components/public/reveal.tsx";
import { Container, SectionHeading } from "@/components/shared/headings.tsx";
import { Button } from "@/components/ui/button";
import { exploreHref } from "@/lib/public-catalog.ts";


const education = [
  { Icon: Recycle, title: "Sort at the source", description: "Keep dry recyclables separate from food waste so more material can be recovered." },
  { Icon: ListChecks, title: "Know your categories", description: "Check accepted examples on each category card before arranging a pickup." },
  { Icon: Package, title: "Prepare your items", description: "Rinse containers and bundle materials loosely so operators can weigh them safely." },
] as const;

export default function Home() {
  return <main>
    <section className="relative overflow-hidden border-b border-border/70 bg-[linear-gradient(135deg,#ECFDF5_0%,#F8FAF8_52%,#FFFFFF_100%)]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 -left-20 size-72 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute top-1/3 right-0 size-80 rounded-full bg-accent/15 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-40 w-72 rounded-full bg-mint/80 blur-2xl" />
      </div>

      <Container className="relative grid items-center gap-12 py-16 sm:py-20 lg:min-h-[44rem] lg:grid-cols-[1.08fr_0.92fr] lg:gap-16 lg:py-24">
        <Reveal className="order-1 max-w-2xl space-y-7">
          <p className="inline-flex w-fit items-center gap-2 rounded-full border border-primary/15 bg-white/85 px-4 py-2 text-sm font-semibold text-forest shadow-sm shadow-primary/5">
            <Leaf aria-hidden="true" className="size-4 text-primary" />
            Built for cleaner communities
          </p>

          <div className="space-y-5">
            <h1 className="font-heading text-page font-bold leading-[0.98] tracking-tight text-heading">
              <span className="block">Cleaner Cities.</span>
              <span className="block text-primary">Greener Tomorrow.</span>
            </h1>
            <p className="max-w-xl text-base leading-8 text-body sm:text-lg">
              Arrange responsible waste pickup, follow every request with clarity, and help recyclable materials reach the right place.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <PickupLink className="min-h-12 w-full justify-center px-6 shadow-md shadow-primary/15 sm:w-auto">
              Request pickup <Truck aria-hidden="true" className="size-4" />
            </PickupLink>
            <Button
              nativeButton={false}
              variant="outline"
              render={<Link href={exploreHref} />}
              className="min-h-12 w-full justify-center border-primary/20 bg-white/70 px-6 text-forest hover:bg-white sm:w-auto"
            >
              Explore services <ArrowRight aria-hidden="true" className="size-4" />
            </Button>
          </div>

          <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 aria-hidden="true" className="size-4 text-primary" />
              Simple pickup requests
            </span>
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 aria-hidden="true" className="size-4 text-primary" />
              Transparent collection process
            </span>
          </div>
        </Reveal>

        <Reveal delay={0.12} className="order-2 relative mx-auto w-full max-w-[36rem] lg:max-w-none">
          <div className="relative lg:ml-auto lg:max-w-[34rem]">
            <div aria-hidden="true" className="absolute -inset-4 rounded-[2.75rem] bg-gradient-to-br from-primary/15 via-mint to-accent/20 blur-2xl sm:-inset-6" />
            <div className="relative overflow-hidden rounded-[2rem] border border-white/80 bg-mint/40 shadow-[0_24px_70px_rgba(6,78,59,0.16)] sm:rounded-[2.5rem]">
              <div className="relative aspect-[4/5] min-h-[320px] sm:aspect-[5/4] lg:aspect-[4/5]">
                <Image
                  src="/images/hero.webp"
                  alt="Green collection truck on a leafy residential street"
                  fill
                  priority
                  sizes="(min-width: 1280px) 34rem, (min-width: 1024px) 42vw, (min-width: 640px) 85vw, 100vw"
                  className="object-cover object-center"
                />
                <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-forest/15 via-transparent to-white/10" />
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:mt-0 lg:block">
              <article className="surface-card flex items-start gap-3 p-4 sm:p-4 lg:absolute lg:-left-10 lg:bottom-10 lg:max-w-[16rem]">
                <div className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl bg-mint text-primary ring-1 ring-primary/10">
                  <Truck aria-hidden="true" className="size-5" />
                </div>
                <div>
                  <p className="font-heading text-base font-semibold text-heading">Easy pickup</p>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">Schedule collection with clear steps from request to pickup.</p>
                </div>
              </article>

              <article className="surface-card flex items-start gap-3 p-4 sm:p-4 lg:absolute lg:-right-6 lg:top-10 lg:max-w-[16rem]">
                <div className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl bg-accent/20 text-forest ring-1 ring-accent/30">
                  <Recycle aria-hidden="true" className="size-5" />
                </div>
                <div>
                  <p className="font-heading text-base font-semibold text-heading">Responsible recycling</p>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">Collected materials are handled with a recycling-first approach.</p>
                </div>
              </article>
            </div>
          </div>
        </Reveal>
      </Container>
    </section>

    <EnvironmentalImpact />

    <section id="benefits" className="scroll-mt-24 border-b border-border/70 bg-[linear-gradient(180deg,#F8FAF8_0%,#FFFFFF_100%)] px-gutter py-section">
      <Container className="space-y-10">
        <Reveal className="max-w-2xl space-y-3">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">Why ECOBIN</p>
          <SectionHeading description="Practical tools for residents, operators and recycling partners.">
            A clearer way to manage everyday waste
          </SectionHeading>
        </Reveal>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-12 lg:auto-rows-[minmax(11rem,auto)]">
          <Reveal className="md:col-span-2 lg:col-span-5 lg:row-span-2" delay={0}>
            <article className="group relative h-full min-h-[20rem] overflow-hidden rounded-3xl border border-border/70 bg-mint shadow-sm shadow-black/[0.03]">
              <Image
                src="/images/why-ecobin.webp"
                alt="Recycling workers in green uniforms sorting materials"
                fill
                sizes="(min-width: 1024px) 38vw, (min-width: 768px) 100vw, 100vw"
                className="object-cover transition-transform duration-500 ease-out motion-reduce:transition-none group-hover:scale-[1.02]"
              />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-forest/65 via-forest/15 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6 sm:p-7">
                <p className="max-w-xs font-heading text-2xl font-semibold leading-tight text-white sm:text-[1.75rem]">
                  Practical support for cleaner neighborhoods.
                </p>
              </div>
            </article>
          </Reveal>

          <Reveal className="lg:col-span-4" delay={0.05}>
            <article className="group flex h-full flex-col rounded-3xl border border-border/80 bg-white p-6 shadow-sm shadow-black/[0.03] transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-[0_16px_36px_rgba(16,42,33,0.08)] sm:p-7">
              <div className="grid size-12 place-items-center rounded-2xl bg-mint text-primary ring-1 ring-primary/10">
                <ClipboardList aria-hidden="true" className="size-6" />
              </div>
              <h3 className="mt-5 font-heading text-xl font-semibold text-heading">Simple requests</h3>
              <p className="mt-2 max-w-sm text-sm leading-7 text-muted-foreground">Describe your materials and choose a pickup slot without paperwork.</p>
            </article>
          </Reveal>

          <Reveal className="lg:col-span-3" delay={0.1}>
            <article className="group flex h-full flex-col rounded-3xl border border-primary/10 bg-mint p-6 shadow-sm shadow-black/[0.02] transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-[0_16px_36px_rgba(16,42,33,0.08)] sm:p-7">
              <div className="grid size-12 place-items-center rounded-2xl bg-white text-primary ring-1 ring-primary/10">
                <ShieldCheck aria-hidden="true" className="size-6" />
              </div>
              <h3 className="mt-5 font-heading text-xl font-semibold text-heading">Tracked progress</h3>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">Follow your request from review through collection and payment.</p>
            </article>
          </Reveal>

          <Reveal className="lg:col-span-3" delay={0.15}>
            <article className="group flex h-full flex-col rounded-3xl border border-forest/20 bg-forest p-6 shadow-sm shadow-forest/10 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_40px_rgba(6,78,59,0.22)] sm:p-7">
              <div className="grid size-12 place-items-center rounded-2xl bg-white/10 text-accent ring-1 ring-white/15">
                <Truck aria-hidden="true" className="size-6" />
              </div>
              <h3 className="mt-5 font-heading text-xl font-semibold text-white">Reliable collection</h3>
              <p className="mt-2 text-sm leading-7 text-emerald-50/85">Assigned operators handle pickup in confirmed service areas.</p>
            </article>
          </Reveal>

          <Reveal className="lg:col-span-4" delay={0.2}>
            <article className="group flex h-full flex-col rounded-3xl border border-border/80 bg-white p-6 shadow-sm shadow-black/[0.03] transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-[0_16px_36px_rgba(16,42,33,0.08)] sm:p-7">
              <div className="grid size-12 place-items-center rounded-2xl bg-accent/20 text-forest ring-1 ring-accent/30">
                <Coins aria-hidden="true" className="size-6" />
              </div>
              <h3 className="mt-5 font-heading text-xl font-semibold text-heading">Transparent pricing</h3>
              <p className="mt-2 max-w-sm text-sm leading-7 text-muted-foreground">Published prices per kilogram, confirmed again after weighing.</p>
            </article>
          </Reveal>
        </div>
      </Container>
    </section>

    <section id="process" className="scroll-mt-24 border-b border-border/70 bg-[linear-gradient(180deg,#F8FAF8_0%,#FFFFFF_100%)] px-gutter py-section">
      <Container className="space-y-10">
        <Reveal className="max-w-2xl space-y-3">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">How it works</p>
          <SectionHeading description="Five clear stages from the first request to responsible recovery.">
            From request to recycling, step by step
          </SectionHeading>
        </Reveal>
        <ProcessTimeline />
      </Container>
    </section>

    <div id="categories" className="scroll-mt-24">
      <CategoryGallery limit={4} showHeader />
    </div>

    <section id="education" className="scroll-mt-24 border-b border-border/70 bg-mint/35 px-gutter py-section">
      <Container className="grid items-center gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:gap-14">
        <Reveal className="relative mx-auto w-full max-w-[34rem] lg:max-w-none">
          <div aria-hidden="true" className="absolute -inset-3 rounded-[2rem] bg-gradient-to-br from-primary/10 via-white/40 to-accent/15 blur-xl" />
          <div className="relative overflow-hidden rounded-[2rem] border border-white/80 bg-white shadow-[0_20px_50px_rgba(16,42,33,0.10)]">
            <div className="relative aspect-[4/3] min-h-[260px] sm:min-h-[340px]">
              <Image
                src="/images/recycling.webp"
                alt="People sorting recyclable materials into color-coded bins"
                fill
                sizes="(min-width: 1024px) 42vw, (min-width: 640px) 90vw, 100vw"
                className="object-cover"
              />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-forest/10 via-transparent to-transparent" />
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.08} className="space-y-6">
          <div className="space-y-3">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">Recycling education</p>
            <SectionHeading description="Small habits make recycling safer and more useful for everyone.">
              Better sorting starts before pickup
            </SectionHeading>
            <p className="max-w-2xl text-base leading-8 text-body">
              Good sorting starts at home. Use the accepted examples on each category to decide what belongs in your pickup, and keep materials dry and loosely bundled.
            </p>
          </div>

          <div className="rounded-2xl border border-border/80 bg-white/85 p-2 shadow-sm shadow-black/[0.02] backdrop-blur-sm sm:p-3">
            {education.map(({ Icon, title, description }, index) => (
              <div key={title} className={index > 0 ? "border-t border-border/70" : undefined}>
                <article className="flex gap-4 px-3 py-4 sm:px-4">
                  <div className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl bg-mint text-primary ring-1 ring-primary/10">
                    <Icon aria-hidden="true" className="size-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-heading text-lg font-semibold text-heading">{title}</h3>
                    <p className="mt-1 text-sm leading-7 text-muted-foreground">{description}</p>
                  </div>
                </article>
              </div>
            ))}
          </div>

          <Button variant="outline" nativeButton={false} render={<Link href="/about" />} className="w-full justify-center border-primary/20 text-forest hover:bg-white sm:w-auto">
            Read our approach <BookOpen aria-hidden="true" className="size-4" />
          </Button>
        </Reveal>
      </Container>
    </section>

    <section id="areas" className="scroll-mt-24 border-b border-border/70 bg-[linear-gradient(180deg,#FFFFFF_0%,#F8FAF8_100%)] px-gutter py-section">
      <Container className="grid items-start gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:gap-14">
        <Reveal className="relative mx-auto w-full max-w-[34rem] lg:max-w-none">
          <div aria-hidden="true" className="absolute -inset-3 rounded-[2rem] bg-gradient-to-br from-primary/10 via-white/40 to-accent/15 blur-xl" />
          <div className="relative overflow-hidden rounded-[2rem] border border-white/80 bg-mint/30 shadow-[0_20px_50px_rgba(16,42,33,0.10)]">
            <div className="relative aspect-[4/3] min-h-[260px] sm:min-h-[340px]">
              <Image
                src="/images/service-area.webp"
                alt="Clean urban neighborhood street with trees and greenery"
                fill
                sizes="(min-width: 1024px) 42vw, (min-width: 640px) 90vw, 100vw"
                className="object-cover"
              />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-forest/10 via-transparent to-transparent" />
            </div>
          </div>
        </Reveal>

        <div className="space-y-6">
          <Reveal className="space-y-3">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">Service areas</p>
            <SectionHeading description="Active pickup locations are published by the operations team.">
              Pickup coverage you can check
            </SectionHeading>
          </Reveal>
          <ActiveAreas />
        </div>
      </Container>
    </section>

    <section id="faq" className="scroll-mt-24 px-gutter py-section">
      <Container className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
        <Reveal className="space-y-4">
          <SectionHeading description="Quick answers before you arrange a collection.">Frequently asked questions</SectionHeading>
          <p className="leading-7">Need more detail? The service and category pages explain each stage and the materials we accept.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" nativeButton={false} render={<Link href="/services" />}>Services</Button>
            <Button variant="outline" nativeButton={false} render={<Link href="/privacy-policy" />}>Privacy policy</Button>
          </div>
        </Reveal>
        <Reveal delay={0.08}><PublicFaq /></Reveal>
      </Container>
    </section>

    <section className="px-gutter pb-section pt-2 sm:pt-0">
      <Container>
        <Reveal>
          <div className="relative overflow-hidden rounded-[2rem] border border-forest/20 bg-forest shadow-[0_20px_60px_rgba(6,78,59,0.18)]">
            <Image
              src="/images/cta.webp"
              alt=""
              aria-hidden="true"
              fill
              sizes="(min-width: 1280px) 76rem, calc(100vw - 2rem)"
              className="object-cover object-center"
            />
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-forest/90 via-forest/75 to-forest/45" />
            <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(163,230,53,0.18),transparent_38%)]" />

            <div className="relative mx-auto flex min-h-[18rem] max-w-3xl flex-col items-center justify-center gap-5 px-6 py-12 text-center sm:px-10 sm:py-14">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-lime-200/90">Ready when you are</p>
              <h2 className="font-heading text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
                Make your next pickup count.
              </h2>
              <p className="max-w-2xl text-base leading-7 text-white/85 sm:text-lg">
                Choose an active category, confirm your area, and follow your request through to responsible recycling.
              </p>
              <PickupLink className="mt-2 min-h-12 bg-accent px-7 text-forest shadow-md shadow-black/10 hover:bg-accent/90 focus-visible:ring-accent/40">
                Request pickup <ArrowRight aria-hidden="true" className="size-4" />
              </PickupLink>
            </div>
          </div>
        </Reveal>
      </Container>
    </section>
  </main>;
}

















