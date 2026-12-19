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
  return (
    <div className="space-y-2">
      <p>
        {processed.length} of {items.length} items processed
      </p>
      <Progress
        aria-label="Recycling progress"
        value={items.length ? (processed.length / items.length) * 100 : 0}
      />
      <p>
        {totals.recyclable / 1000} kg recyclable · {totals.residual / 1000} kg non-recyclable
      </p>
    </div>
  );
}
