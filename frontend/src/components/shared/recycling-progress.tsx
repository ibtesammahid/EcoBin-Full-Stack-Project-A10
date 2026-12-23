import { Progress } from "@/components/ui/progress";

export interface SortedItem {
  processingStatus: string;
  recycling?: {
    recyclableWeight: number;
    nonRecyclableWeight: number;
    recyclingCenterName?: string;
    notes?: string;
    processedAt: string;
  };
}
export function RecyclingProgress({ items }: { items: SortedItem[] }) {
  const processed = items.filter((i) => i.processingStatus === "PROCESSED");
  const totals = processed.reduce(
    (sum, i) => ({
      recyclable: sum.recyclable + Math.round((i.recycling?.recyclableWeight ?? 0) * 1000),
      residual: sum.residual + Math.round((i.recycling?.nonRecyclableWeight ?? 0) * 1000),
    }),
    { recyclable: 0, residual: 0 },
  );
  const percent = items.length ? (processed.length / items.length) * 100 : 0;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="font-medium text-heading">{processed.length} of {items.length} items processed</p>
        <p className="text-muted-foreground">{Math.round(percent)}%</p>
      </div>
      <Progress aria-label="Recycling progress" value={percent} className="gap-0" />
      <div className="grid gap-2 text-sm sm:grid-cols-2">
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-800"><span className="font-semibold">{totals.recyclable / 1000} kg</span> recyclable</p>
        <p className="rounded-lg bg-zinc-100 px-3 py-2 text-zinc-700"><span className="font-semibold">{totals.residual / 1000} kg</span> non-recyclable</p>
      </div>
    </div>
  );
}
