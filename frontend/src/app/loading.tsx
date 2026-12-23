import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return <main className="min-h-svh bg-background">
    <div role="status" aria-live="polite" className="mx-auto w-full max-w-5xl space-y-5 px-gutter py-12 sm:py-16">
      <p className="text-sm font-medium text-muted-foreground">Loading ECOBIN...</p>
      <Skeleton className="h-10 w-2/3 rounded-xl" />
      <Skeleton className="h-5 w-full max-w-2xl rounded-lg" />
      <Skeleton className="h-40 w-full rounded-2xl" />
      <Skeleton className="h-40 w-full rounded-2xl" />
      <span className="sr-only">Loading content</span>
    </div>
  </main>;
}
