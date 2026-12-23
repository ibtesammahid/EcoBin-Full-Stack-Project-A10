import { Sprout } from "lucide-react";
import { cn } from "@/lib/utils";

type LogoProps = {
  tone?: "default" | "inverse";
  className?: string;
};

export function Logo({ tone = "default", className }: LogoProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 font-heading text-xl font-bold tracking-tight",
        tone === "inverse" ? "text-white" : "text-heading",
        className
      )}
    >
      <span
        className={cn(
          "grid size-9 place-items-center rounded-xl",
          tone === "inverse" ? "bg-accent text-forest ring-1 ring-white/10" : "bg-primary text-primary-foreground"
        )}
      >
        <Sprout aria-hidden="true" className="size-6" />
      </span>
      ECOBIN
    </span>
  );
}
