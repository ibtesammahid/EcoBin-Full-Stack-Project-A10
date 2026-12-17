import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Container({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("mx-auto w-full max-w-7xl px-gutter", className)} {...props} />;
}

interface HeadingProps {
  children: ReactNode;
  description?: ReactNode;
  id?: string;
}

export function PageHeading({ children, description, id }: HeadingProps) {
  return (
    <header className="space-y-2">
      <h1 id={id} className="font-heading text-page leading-tight font-bold tracking-tight">{children}</h1>
      {description && <p className="max-w-prose text-foreground">{description}</p>}
    </header>
  );
}

export function SectionHeading({ children, description, id }: HeadingProps) {
  return (
    <div className="space-y-1">
      <h2 id={id} className="font-heading text-section leading-tight font-semibold">{children}</h2>
      {description && <p className="max-w-prose text-foreground">{description}</p>}
    </div>
  );
}
