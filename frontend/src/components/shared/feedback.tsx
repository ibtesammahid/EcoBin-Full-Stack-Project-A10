import type { ReactNode } from "react";

export function EmptyState({ title, description, action }: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="space-y-3 rounded-2xl border border-dashed border-border/80 bg-muted/20 p-8 text-center text-card-foreground sm:p-10">
      <p className="font-heading text-lg font-semibold text-heading">{title}</p>
      {description && <p className="mx-auto max-w-2xl text-sm leading-7 text-muted-foreground">{description}</p>}
      {action && <div className="flex justify-center pt-1">{action}</div>}
    </div>
  );
}

export function ErrorMessage({ children, id, onRetry }: { children: ReactNode; id?: string; onRetry?: () => void }) {
  return <p id={id} role="alert" className="rounded-xl border border-destructive/20 bg-destructive/[0.04] px-4 py-3 text-sm font-medium text-destructive">{children} {onRetry && <button type="button" className="font-semibold underline underline-offset-4" onClick={onRetry}>Try again</button>}</p>;
}
