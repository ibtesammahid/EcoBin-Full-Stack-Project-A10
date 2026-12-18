import { Container, PageHeading, SectionHeading } from "@/components/shared/headings.tsx";

export const metadata = {
  title: "Terms of service | ECOBIN",
  description: "Terms that apply when you use ECOBIN collection and recycling services.",
};

const sections = [
  {
    title: "Using the service",
    paragraphs: [
      "ECOBIN helps you arrange waste collection, follow request progress and review recycling outcomes. Provide accurate pickup details and choose materials from the active categories published on this site.",
      "You must be able to access the address you provide at the confirmed collection time. Operators may decline items that are not listed in the selected categories or that cannot be handled safely.",
    ],
  },
  {
    title: "Requests, pricing and payment",
    paragraphs: [
      "Published prices are per kilogram and are an estimate until the collection is weighed. The final fee is shown in your account after collection and must be paid before the request is completed.",
      "Pickup slots are subject to operator confirmation. Requests can be rejected or rescheduled where an address is outside active service areas or the materials cannot be collected.",
    ],
  },
  {
    title: "Accounts and acceptable use",
    paragraphs: [
      "Keep your account credentials private and use the service only for lawful waste collection. Do not submit false request details or interfere with the systems that operate the service.",
      "Roles limit what each account can do: customers arrange pickups, operators carry out collection and recycling work, and administrators manage the catalog and service settings.",
    ],
  },
  {
    title: "Availability and changes",
    paragraphs: [
      "Categories, service areas and recycling centers may change as operations develop. Historical records remain available in the relevant accounts even when a catalog item is no longer active.",
      "We may update these terms as the service grows. Continued use after an update means you accept the revised terms.",
    ],
  },
];

export default function TermsPage() {
  return <main className="py-section">
    <Container className="space-y-10">
      <PageHeading description="These terms govern your use of ECOBIN's public information and collection workspace.">
        Terms of service
      </PageHeading>
      <p className="text-sm text-muted-foreground">Last updated: 18 December 2026</p>
      <div className="space-y-8">
        {sections.map(section => <section key={section.title} className="space-y-3 border-t pt-6">
          <SectionHeading>{section.title}</SectionHeading>
          {section.paragraphs.map(paragraph => <p key={paragraph} className="max-w-3xl leading-8">{paragraph}</p>)}
        </section>)}
      </div>
    </Container>
  </main>;
}
