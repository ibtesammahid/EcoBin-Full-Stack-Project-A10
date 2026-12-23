import Link from "next/link";
import { BriefcaseBusiness, Camera, Link2, Mail, Phone, type LucideIcon } from "lucide-react";
import { ActiveCategories } from "@/components/navigation/active-categories";
import { BackToTopButton } from "@/components/navigation/back-to-top-button";
import { Logo } from "@/components/shared/logo";
import { legalLinks, publicNavigation } from "@/lib/public-catalog.ts";

function safeSocialUrl(value: string | undefined) {
  if (!value?.trim()) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

const socialLinks: { label: string; Icon: LucideIcon; href: string | undefined }[] = [
  { label: "Facebook", Icon: Link2, href: safeSocialUrl(process.env.NEXT_PUBLIC_FACEBOOK_URL) },
  { label: "Instagram", Icon: Camera, href: safeSocialUrl(process.env.NEXT_PUBLIC_INSTAGRAM_URL) },
  { label: "LinkedIn", Icon: BriefcaseBusiness, href: safeSocialUrl(process.env.NEXT_PUBLIC_LINKEDIN_URL) },
];

export function SiteFooter() {
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim();
  const phone = process.env.NEXT_PUBLIC_CONTACT_PHONE?.trim();

  return (
    <footer className="bg-forest text-white">
      <div className="mx-auto w-full max-w-[var(--container-max)] px-gutter py-12 sm:py-14 lg:py-16">
        <div className="grid gap-10 border-b border-white/12 pb-10 md:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          <section className="space-y-5">
            <Link
              href="/"
              aria-label="ECOBIN home"
              className="inline-flex rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-forest"
            >
              <Logo tone="inverse" />
            </Link>
            <p className="max-w-sm text-sm leading-7 text-white/75">
              A simpler way to arrange responsible waste collection and find recycling options in your community.
            </p>
            <div className="flex items-center gap-3">
              {socialLinks
                .filter((link): link is { label: string; Icon: LucideIcon; href: string } => Boolean(link.href))
                .map(({ label, Icon, href }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noreferrer noopener"
                    aria-label={`ECOBIN on ${label}`}
                    className="grid size-10 place-items-center rounded-full border border-white/15 bg-white/5 text-white transition-colors hover:border-accent/40 hover:bg-accent/10 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-forest"
                  >
                    <Icon aria-hidden="true" className="size-4" />
                  </a>
                ))}
            </div>
          </section>

          <nav aria-label="Footer quick links" className="space-y-4">
            <h2 className="font-heading text-base font-semibold text-white">Quick links</h2>
            <ul className="space-y-3 text-sm">
              {publicNavigation.map((link) => (
                <li key={link.href}>
                  <Link
                    className="inline-flex rounded-sm text-white/75 transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-forest"
                    href={link.href}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <section className="space-y-4">
            <h2 className="font-heading text-base font-semibold text-white">Active categories</h2>
            <ActiveCategories />
            <Link
              href="/waste-categories"
              className="inline-flex rounded-sm text-sm font-medium text-accent transition-colors hover:text-accent/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-forest"
            >
              View all categories
            </Link>
          </section>

          <section className="space-y-4">
            <h2 className="font-heading text-base font-semibold text-white">Contact</h2>
            {email || phone ? (
              <ul className="space-y-3 text-sm">
                {email && (
                  <li className="flex items-start gap-3">
                    <Mail aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent" />
                    <a
                      className="break-all rounded-sm text-white/75 transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-forest"
                      href={`mailto:${email}`}
                    >
                      {email}
                    </a>
                  </li>
                )}
                {phone && (
                  <li className="flex items-start gap-3">
                    <Phone aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent" />
                    <a
                      className="rounded-sm text-white/75 transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-forest"
                      href={`tel:${phone}`}
                    >
                      {phone}
                    </a>
                  </li>
                )}
              </ul>
            ) : (
              <p className="text-sm leading-7 text-white/65">Contact details will appear here when they are available.</p>
            )}
          </section>
        </div>

        <div className="flex flex-col gap-5 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
            <p className="text-sm text-white/65">© ECOBIN. All rights reserved.</p>
            <nav aria-label="Legal links" className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              {legalLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="rounded-sm text-white/75 transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-forest"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>

          <BackToTopButton />
        </div>
      </div>
    </footer>
  );
}


