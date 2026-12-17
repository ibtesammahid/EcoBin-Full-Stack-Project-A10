export function DashboardSection({ title, description, emptyMessage = "No records to show yet." }: {
  title: string;
  description: string;
  emptyMessage?: string;
}) {
  return <section className="mx-auto w-full max-w-7xl space-y-6">
    <header className="space-y-2">
      <p className="text-sm font-semibold uppercase tracking-wide text-primary">ECOBIN workspace</p>
      <h1 className="text-page font-bold tracking-tight text-heading">{title}</h1>
      <p className="max-w-3xl leading-7">{description}</p>
    </header>
    <div className="rounded-2xl border border-dashed bg-card p-8 text-center sm:p-12" role="status">
      <p className="font-semibold text-heading">Nothing here yet</p>
      <p className="mt-2 text-sm text-muted-foreground">{emptyMessage}</p>
    </div>
  </section>;
}
