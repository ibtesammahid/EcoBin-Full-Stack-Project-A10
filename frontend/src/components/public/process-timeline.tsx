import { Reveal } from "@/components/public/reveal.tsx";
import { processSteps } from "@/lib/public-catalog.ts";
import { cn } from "@/lib/utils";

const accents = [
  "bg-primary text-primary-foreground ring-primary/15",
  "bg-accent/25 text-forest ring-accent/40",
  "bg-primary text-primary-foreground ring-primary/15",
  "bg-accent/25 text-forest ring-accent/40",
  "bg-primary text-primary-foreground ring-primary/15",
];

export function ProcessTimeline() {
  return (
    <ol className="relative grid gap-6 md:gap-4 lg:grid-cols-5 lg:gap-6">
      <div
        aria-hidden="true"
        className="absolute left-5 top-5 bottom-5 w-px bg-border lg:left-[10%] lg:right-[10%] lg:top-6 lg:bottom-auto lg:h-px lg:w-auto"
      />
      {processSteps.map((step, index) => (
        <li key={step.title} className="relative min-w-0">
          <Reveal delay={index * 0.06} className="h-full">
            <article className="relative flex gap-4 lg:h-full lg:flex-col lg:items-center lg:gap-4 lg:text-center">
              <div className="relative z-10 shrink-0">
                <span
                  className={cn(
                    "grid size-10 place-items-center rounded-full text-sm font-bold shadow-sm ring-1 ring-inset sm:size-12 sm:text-base",
                    accents[index % accents.length]
                  )}
                  aria-hidden="true"
                >
                  {index + 1}
                </span>
              </div>

              <div className="min-w-0 flex-1 pt-1 lg:pt-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary/80">
                  Step {index + 1}
                </p>
                <h3 className="mt-2 font-heading text-lg font-semibold text-heading sm:text-xl">
                  {step.title}
                </h3>
                <p className="mt-2 max-w-xs text-sm leading-7 text-muted-foreground lg:mx-auto">
                  {step.description}
                </p>
              </div>
            </article>
          </Reveal>
        </li>
      ))}
    </ol>
  );
}
