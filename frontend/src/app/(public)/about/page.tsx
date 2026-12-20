import Link from "next/link";
import { HeartHandshake, Leaf, Recycle, ShieldCheck } from "lucide-react";
import { PickupLink } from "@/components/public/pickup-link.tsx";
import { Reveal } from "@/components/public/reveal.tsx";
import { Container, PageHeading, SectionHeading } from "@/components/shared/headings.tsx";
import { Button } from "@/components/ui/button";

const impact = [
  { Icon: Recycle, title: "More materials recovered", description: "Every published category tells residents what can be collected and where it can go after pickup." },
  { Icon: ShieldCheck, title: "Clearer accountability", description: "Requests, assignments and status changes stay visible so nobody has to guess what happens next." },
  { Icon: HeartHandshake, title: "Stronger local habits", description: "Accessible guidance turns responsible disposal into a routine for households and communities." },
];

export const metadata = {
  title: "About ECOBIN",
  description: "Learn about ECOBIN's mission to make responsible waste collection and recycling easier.",
};

export default function AboutPage() {
  return <main className="py-section">
    <Container className="space-y-12">
      <Reveal><PageHeading description="ECOBIN connects residents, collection operators and recycling centers in one clear workflow.">
        About ECOBIN
      </PageHeading></Reveal>

      <Reveal className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-50 to-lime-50 p-8 sm:p-12">
        <div className="max-w-3xl space-y-4">
          <p className="text-sm font-bold uppercase tracking-widest text-primary">Our mission</p>
          <h2 className="text-section font-bold text-heading">Make responsible disposal the easy choice</h2>
          <p className="text-lg leading-8">We believe that collecting waste should be simple to arrange, simple to follow and honest about where materials go. ECOBIN brings the whole journey into one place—from the first request to confirmed recycling.</p>
        </div>
        <Leaf aria-hidden="true" className="absolute -bottom-8 -right-8 size-48 text-emerald-700/10" />
      </Reveal>

      <section className="space-y-6">
        <Reveal><SectionHeading description="The difference we aim to make in every community we serve.">Our impact</SectionHeading></Reveal>
        <div className="card-grid">{impact.map(({ Icon, title, description }, index) => <Reveal key={title} delay={index * 0.06}>
          <article className="h-full rounded-2xl border bg-card p-6 shadow-sm">
            <Icon aria-hidden="true" className="size-7 text-primary" />
            <h3 className="mt-4 text-xl font-semibold text-heading">{title}</h3>
            <p className="mt-2 leading-7">{description}</p>
          </article>
        </Reveal>)}</div>
      </section>

      <section className="grid gap-8 rounded-2xl border bg-card p-8 lg:grid-cols-2">
        <Reveal className="space-y-4">
          <SectionHeading description="Residents, operators and recycling partners each have a clear role.">How we work together</SectionHeading>
          <p className="leading-8">Residents choose from published categories and active areas. Operators review and carry out collections, record final weights and note recycling outcomes. The service keeps those steps connected so information is not lost along the way.</p>
        </Reveal>
        <Reveal delay={0.08} className="flex flex-col items-start justify-center gap-4">
          <p className="leading-7">Want to see the full journey before signing up? Our service page explains every stage.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" nativeButton={false} render={<Link href="/services" />}>See how it works</Button>
            <PickupLink />
          </div>
        </Reveal>
      </section>
    </Container>
  </main>;
}
