import Image from "next/image";
import type { ReactNode } from "react";
import { Logo } from "@/components/shared/logo";
import { cn } from "@/lib/utils";

type AuthLayoutProps = {
  imageSrc: string;
  imageAlt: string;
  imageTagline: string;
  imageMessage: string;
  formSide: "left" | "right";
  children: ReactNode;
};

export function AuthLayout({
  imageSrc,
  imageAlt,
  imageTagline,
  imageMessage,
  formSide,
  children,
}: AuthLayoutProps) {
  const imagePanel = (
    <div className="relative hidden min-h-[320px] lg:block">
      <Image
        src={imageSrc}
        alt={imageAlt}
        fill
        priority
        sizes="(min-width: 1024px) 50vw, 0vw"
        className="object-cover"
      />
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-br from-forest/88 via-forest/72 to-primary/45" />
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-forest/70 via-forest/20 to-transparent" />
      <div className="relative flex h-full flex-col justify-between p-8 xl:p-12">
        <Logo tone="inverse" />
        <div className="max-w-md space-y-4">
          <p className="inline-flex w-fit rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-white/90 backdrop-blur-sm">
            ECOBIN
          </p>
          <p className="font-heading text-3xl font-bold leading-tight tracking-tight text-white xl:text-4xl">
            {imageTagline}
          </p>
          <p className="text-base leading-7 text-white/80">{imageMessage}</p>
        </div>
      </div>
    </div>
  );

  const formPanel = (
    <div className="flex min-h-svh items-center justify-center bg-white px-4 py-8 sm:px-6 sm:py-10">
      <div className="w-full max-w-[440px]">{children}</div>
    </div>
  );

  return (
    <main className="min-h-svh bg-white">
      <div className={cn("grid min-h-svh lg:grid-cols-2", formSide === "left" ? "lg:[&>*:first-child]:order-2 lg:[&>*:last-child]:order-1" : "")}>
        {formSide === "right" ? (
          <>
            {formPanel}
            {imagePanel}
          </>
        ) : (
          <>
            {imagePanel}
            {formPanel}
          </>
        )}
      </div>
    </main>
  );
}
