"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { useInView, useReducedMotion } from "motion/react";
import { Container } from "@/components/shared/headings.tsx";
import { ErrorMessage } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { useActiveAreas } from "@/lib/use-public-catalog.ts";

function AnimatedNumber({ value }: { value: number }) {
  const reducedMotion = useReducedMotion();
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!inView || reducedMotion) return;

    let frame = 0;
    const duration = 900;
    const start = performance.now();

    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
      setDisplay(Math.round(eased * value));
      if (progress < 1) {
        frame = window.requestAnimationFrame(tick);
      }
    };

    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [inView, reducedMotion, value]);

  const shown = !inView ? 0 : reducedMotion ? value : display;
  return <span ref={ref}>{new Intl.NumberFormat("en-US").format(shown)}</span>;
}

export function EnvironmentalImpact() {
  const { total, loading, error, reload } = useActiveAreas(1);

  // Only this metric is supported by existing public data (active areas total).
  // Unsupported metrics (total waste collected/recycled/successful pickups) are intentionally omitted.
  if (!loading && !error && total === null) return null;

  return (
    <section aria-labelledby="environmental-impact-heading" className="border-b border-border/70 bg-white">
      <Container className="py-8 sm:py-10">
        <div className="rounded-2xl border border-border/80 bg-[linear-gradient(180deg,#FFFFFF_0%,#F8FAF8_100%)] px-5 py-6 shadow-sm shadow-black/[0.02] sm:px-8 sm:py-7">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl space-y-2">
              <p className="text-sm font-semibold uppercase tracking-wide text-primary">Environmental impact</p>
              <h2 id="environmental-impact-heading" className="font-heading text-2xl font-semibold tracking-tight text-heading sm:text-3xl">
                A growing network for cleaner communities
              </h2>
              <p className="text-sm leading-7 text-muted-foreground sm:text-base">
                Publicly available service coverage, shown with verified operational data.
              </p>
            </div>

            <div className="min-w-0 lg:min-w-[18rem] lg:border-l lg:border-border/80 lg:pl-8">
              <div className="flex items-center gap-4 rounded-2xl bg-mint/50 px-4 py-4 ring-1 ring-primary/10 sm:px-5">
                <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-accent/20 text-forest ring-1 ring-accent/30">
                  <MapPin aria-hidden="true" className="size-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-muted-foreground">Active Service Areas</p>
                  {loading ? (
                    <div className="mt-2 space-y-2" role="status" aria-live="polite" aria-label="Loading active service areas">
                      <div className="h-9 w-20 animate-pulse rounded-md bg-primary/10" />
                      <span className="sr-only">Loading active service areas...</span>
                    </div>
                  ) : error ? (
                    <div className="mt-2 space-y-2">
                      <ErrorMessage>Could not load active service areas.</ErrorMessage>
                      <Button type="button" variant="outline" size="sm" onClick={reload}>Try again</Button>
                    </div>
                  ) : (
                    <div className="mt-1 flex items-baseline gap-2">
                      <p className="font-heading text-4xl font-bold leading-none tracking-tight text-forest sm:text-5xl">
                        <AnimatedNumber value={total ?? 0} />
                      </p>
                      <span className="text-sm font-medium text-muted-foreground">areas</span>
                    </div>
                  )}
                </div>
              </div>
              {!loading && !error && total === 0 && (
                <p className="mt-3 text-sm text-muted-foreground">No active service areas are published yet.</p>
              )}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
