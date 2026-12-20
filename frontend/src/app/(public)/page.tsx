import Link from "next/link";
import {
  ArrowRight, BookOpen, CheckCircle2, ClipboardList, Coins, Leaf,
  MapPin, Recycle, ShieldCheck, Truck,
} from "lucide-react";
import { ActiveAreas } from "@/components/public/active-areas.tsx";
import { CategoryGallery } from "@/components/public/category-gallery.tsx";
import { PickupLink } from "@/components/public/pickup-link.tsx";
import { PublicFaq } from "@/components/public/public-faq.tsx";
import { Reveal } from "@/components/public/reveal.tsx";
import { Container, SectionHeading } from "@/components/shared/headings.tsx";
import { Button } from "@/components/ui/button";
import { exploreHref, processSteps } from "@/lib/public-catalog.ts";

const benefits = [
  { Icon: ClipboardList, title: "Simple requests", description: "Describe your materials and choose a pickup slot without paperwork." },
  { Icon: ShieldCheck, title: "Tracked progress", description: "Follow your request from review through collection and payment." },
  { Icon: Truck, title: "Reliable collection", description: "Assigned operators handle pickup in confirmed service areas." },
  { Icon: Coins, title: "Transparent pricing", description: "Published prices per kilogram, confirmed again after weighing." },
];

const education = [
  { title: "Sort at the source", description: "Keep dry recyclables separate from food waste so more material can be recovered." },
  { title: "Know your categories", description: "Check accepted examples on each category card before arranging a pickup." },
  { title: "Prepare your items", description: "Rinse containers and bundle materials loosely so operators can weigh them safely." },
];

export default function Home() {
  return <main>
    <section className="relative overflow-hidden border-b bg-gradient-to-br from-emerald-50 via-background to-lime-50">
      <Container className="grid min-h-[32rem] items-center gap-10 py-16 lg:grid-cols-[1.2fr_0.8fr] lg:py-24">
        <Reveal className="space-y-7">
          <p className="inline-flex rounded-full border border-emerald-200 bg-white/80 px-4 py-2 text-sm font-semibold text-primary">
            A cleaner path from pickup to recycling
          </p>
          <h1 className="max-w-3xl text-page font-bold leading-tight tracking-tight text-heading">
            Waste collection that works for your community.
          </h1>
          <p className="max-w-2xl text-lg leading-8">
            Arrange a pickup, track your requests and send recovered materials to registered recycling centers—all in one place.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button nativeButton={false} render={<Link href={exploreHref} />} className="min-h-11 px-5">
              Explore services <ArrowRight aria-hidden="true" />
            </Button>
            <PickupLink variant="outline" className="min-h-11 px-5" />
          </div>
        </Reveal>
        <Reveal delay={0.1}>
          <div role="img" aria-label="Illustration of a pickup request moving through collection, payment and recycling" className="mx-auto grid aspect-square w-full max-w-sm place-items-center rounded-[3rem] bg-emerald-100/80 p-8 shadow-inner sm:max-w-md">
            <div className="grid aspect-square w-full place-items-center rounded-full border-2 border-dashed border-emerald-700/30 bg-white/70 text-center">
              <div className="space-y-3 px-8">
                <Recycle aria-hidden="true" className="mx-auto size-20 text-primary" />
                <p className="text-2xl font-semibold text-heading">Reuse · Recycle · Renew</p>
                <p className="text-sm">Better habits, one collection at a time</p>
              </div>
            </div>
          </div>
        </Reveal>
      </Container>
    </section>

    <section id="benefits" className="scroll-mt-24 border-b px-gutter py-section">
      <Container className="space-y-8">
        <Reveal><SectionHeading description="Practical tools for residents, operators and recycling partners.">Why ECOBIN</SectionHeading></Reveal>
        <div className="card-grid">{benefits.map(({ Icon, title, description }, index) => <Reveal key={title} delay={index * 0.05}>
          <article className="h-full rounded-2xl border bg-card p-6 shadow-sm">
            <Icon aria-hidden="true" className="size-7 text-primary" />
            <h3 className="mt-4 text-xl font-semibold text-heading">{title}</h3>
            <p className="mt-2 leading-7">{description}</p>
          </article>
        </Reveal>)}</div>
      </Container>
    </section>

    <section id="process" className="scroll-mt-24 border-b bg-muted/50 px-gutter py-section">
      <Container className="space-y-8">
        <Reveal><SectionHeading description="Five clear stages from the first request to responsible recovery.">How the service works</SectionHeading></Reveal>
        <ol className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          {processSteps.map((step, index) => <li key={step.title} className="h-full">
            <Reveal delay={index * 0.05} className="h-full">
              <article className="flex h-full flex-col gap-3 rounded-2xl border bg-card p-5 shadow-sm">
                <span className="grid size-9 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{index + 1}</span>
                <h3 className="font-semibold text-heading">{step.title}</h3>
                <p className="text-sm leading-7">{step.description}</p>
              </article>
            </Reveal>
          </li>)}
        </ol>
      </Container>
    </section>

    <section id="categories" className="scroll-mt-24 border-b px-gutter py-section">
      <Container className="space-y-8">
        <Reveal className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <SectionHeading description="Active categories are loaded directly from the collection catalog.">Materials we collect</SectionHeading>
          <Button variant="outline" nativeButton={false} render={<Link href="/waste-categories" />}>View all categories <ArrowRight aria-hidden="true" /></Button>
        </Reveal>
        <CategoryGallery limit={6} />
      </Container>
    </section>

    <section id="education" className="scroll-mt-24 border-b bg-muted/50 px-gutter py-section">
      <Container className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
        <Reveal className="space-y-4">
          <SectionHeading description="Small habits make recycling safer and more useful for everyone.">Recycling education</SectionHeading>
          <p className="leading-8">Good sorting starts at home. Use the accepted examples on each category to decide what belongs in your pickup, and keep materials dry and loosely bundled.</p>
          <Button variant="outline" nativeButton={false} render={<Link href="/about" />}>Read our approach <BookOpen aria-hidden="true" /></Button>
        </Reveal>
        <div className="space-y-3">{education.map(({ title, description }, index) => <Reveal key={title} delay={index * 0.06}>
          <article className="flex gap-3 rounded-xl border bg-card p-5">
            <CheckCircle2 aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
            <div><h3 className="font-semibold text-heading">{title}</h3><p className="text-sm leading-7">{description}</p></div>
          </article>
        </Reveal>)}</div>
      </Container>
    </section>

    <section id="areas" className="scroll-mt-24 border-b px-gutter py-section">
      <Container className="space-y-6">
        <Reveal><SectionHeading description="Active pickup locations are published by the operations team.">Service areas</SectionHeading></Reveal>
        <ActiveAreas />
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><MapPin aria-hidden="true" className="size-4" />Pickup availability follows the active areas list above.</p>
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

    <section className="border-t bg-primary/5 px-gutter py-section">
      <Reveal className="mx-auto flex max-w-4xl flex-col items-center gap-5 text-center">
        <Leaf aria-hidden="true" className="size-10 text-primary" />
        <h2 className="text-section font-bold text-heading">Ready to arrange a pickup?</h2>
        <p className="max-w-2xl leading-7">Choose an active category, confirm your area and follow your request through to recycling.</p>
        <PickupLink className="min-h-11 px-6" />
      </Reveal>
    </section>
  </main>;
}
