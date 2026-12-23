import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Container({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("mx-auto w-full max-w-[var(--container-max)] px-gutter", className)} {...props} />;
}

interface HeadingProps {
  children: ReactNode;
  description?: ReactNode;
  id?: string;
}

export function PageHeading({ children, description, id }: HeadingProps) {
  return (
    <header className="space-y-3">
      <h1 id={id} className="font-heading text-page font-bold leading-[1.1] tracking-tight text-heading">{children}</h1>
      {description && <p className="max-w-2xl text-base leading-7 text-body sm:text-lg">{description}</p>}
    </header>
  );
}

export function SectionHeading({ children, description, id }: HeadingProps) {
  return (
    <div className="space-y-3">
      <h2 id={id} className="font-heading text-section font-semibold leading-[1.15] tracking-tight text-heading">{children}</h2>
      {description && <p className="max-w-2xl text-base leading-7 text-body">{description}</p>}
    </div>
  );
}
