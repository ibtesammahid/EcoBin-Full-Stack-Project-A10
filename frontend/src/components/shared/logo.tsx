import { Sprout } from "lucide-react";

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 font-heading text-xl font-bold tracking-tight text-heading">
      <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
        <Sprout aria-hidden="true" className="size-6" />
      </span>
      ECOBIN
    </span>
  );
}
