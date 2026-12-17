import type { ReactNode } from "react";

export function EmptyState({ title, description, action }: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="space-y-2 rounded-xl border border-dashed bg-card p-6 text-center text-card-foreground">
      <p className="font-semibold text-heading">{title}</p>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}

export function ErrorMessage({ children, id }: { children: ReactNode; id?: string }) {
  return <p id={id} role="alert" className="text-sm font-medium text-destructive">{children}</p>;
}
