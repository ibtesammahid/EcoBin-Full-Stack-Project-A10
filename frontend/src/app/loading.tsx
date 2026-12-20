import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return <div role="status" className="mx-auto w-full max-w-5xl space-y-4 px-gutter py-12">
    <p>Loading ECOBIN…</p><Skeleton className="h-8 w-2/3" /><Skeleton className="h-28 w-full" />
  </div>;
}
