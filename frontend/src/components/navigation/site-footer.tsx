import Link from "next/link";
import { BriefcaseBusiness, Camera, Link2, Mail, Phone, type LucideIcon } from "lucide-react";
import { Logo } from "@/components/shared/logo";
import { ActiveCategories } from "@/components/navigation/active-categories";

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
  const hasSocialLinks = socialLinks.some(link => link.href);

  return <footer className="border-t bg-card text-card-foreground">
    <div className="mx-auto grid w-full max-w-7xl gap-10 px-gutter py-12 md:grid-cols-2 lg:grid-cols-4">
      <section className="space-y-4">
        <Link href="/" aria-label="ECOBIN home"><Logo /></Link>
        <p className="max-w-sm text-sm leading-6">A simpler way to arrange responsible waste collection and find recycling options in your community.</p>
        <div className="flex items-center gap-2">
          {socialLinks.filter(link => link.href).map(({ label, Icon, href }) => <a key={label} href={href} target="_blank" rel="noreferrer" aria-label={`ECOBIN on ${label}`} className="rounded-full border p-2 text-primary hover:bg-muted"><Icon aria-hidden="true" className="size-4" /></a>)}
          {!hasSocialLinks && <p className="text-sm text-muted-foreground">Social links are not configured yet.</p>}
        </div>
      </section>

      <nav aria-label="Footer quick links" className="space-y-4">
        <h2 className="font-semibold text-heading">Quick links</h2>
        <ul className="space-y-2 text-sm">
          <li><Link className="hover:text-primary" href="/">Home</Link></li>
          <li><Link className="hover:text-primary" href="/#about">About Us</Link></li>
          <li><Link className="hover:text-primary" href="/#services">Services</Link></li>
          <li><Link className="hover:text-primary" href="/#categories">Categories</Link></li>
          <li><Link className="hover:text-primary" href="/privacy">Privacy</Link></li>
          <li><Link className="hover:text-primary" href="/terms">Terms</Link></li>
        </ul>
      </nav>

      <section className="space-y-4">
        <h2 className="font-semibold text-heading">Active categories</h2>
        <ActiveCategories />
      </section>

      <section className="space-y-4">
        <h2 className="font-semibold text-heading">Contact</h2>
        <ul className="space-y-3 text-sm">
          <li className="flex items-start gap-2"><Mail aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
            {email ? <a className="break-all hover:text-primary" href={`mailto:${email}`}>{email}</a> : <span>Email: not configured</span>}
          </li>
          <li className="flex items-start gap-2"><Phone aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
            {phone ? <a className="hover:text-primary" href={`tel:${phone}`}>{phone}</a> : <span>Phone: not configured</span>}
          </li>
        </ul>
        {(!email || !phone) && <p className="text-xs text-muted-foreground" role="status">Contact details are incomplete; add the public contact values to the frontend environment.</p>}
      </section>
    </div>
    <div className="border-t">
      <p className="mx-auto w-full max-w-7xl px-gutter py-4 text-sm text-muted-foreground">© ECOBIN. All rights reserved.</p>
    </div>
  </footer>;
}
