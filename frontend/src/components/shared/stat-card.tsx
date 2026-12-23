import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";

interface StatCardProps {
  label: string;
  value: string | number;
  description?: ReactNode;
}

export function StatCard({ label, value, description }: StatCardProps) {
  return (
    <Card className="h-full border-border/80 bg-white">
      <CardContent className="flex flex-1 flex-col gap-3 p-5">
        <dl className="space-y-2">
          <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
          <dd className="font-heading text-3xl font-semibold tracking-tight text-heading tabular-nums">{value}</dd>
        </dl>
        {description && <p className="mt-auto text-sm leading-6 text-muted-foreground">{description}</p>}
      </CardContent>
    </Card>
  );
}
