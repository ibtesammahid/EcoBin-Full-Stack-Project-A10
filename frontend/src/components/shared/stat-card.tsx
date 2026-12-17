import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";

interface StatCardProps {
  label: string;
  value: string | number;
  description?: ReactNode;
}

export function StatCard({ label, value, description }: StatCardProps) {
  return (
    <Card className="h-full">
      <CardContent className="flex flex-1 flex-col gap-2">
        <dl>
          <dt className="text-sm font-medium">{label}</dt>
          <dd className="mt-1 text-3xl font-semibold text-heading tabular-nums">{value}</dd>
        </dl>
        {description && <p className="mt-auto text-sm">{description}</p>}
      </CardContent>
    </Card>
  );
}
