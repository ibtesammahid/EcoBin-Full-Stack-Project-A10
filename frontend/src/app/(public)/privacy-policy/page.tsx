import { Container, PageHeading, SectionHeading } from "@/components/shared/headings.tsx";

export const metadata = {
  title: "Privacy policy | ECOBIN",
  description: "How ECOBIN handles account, collection and payment information.",
};

const sections = [
  {
    title: "Information we use",
    paragraphs: [
      "ECOBIN uses the details you provide when you register—such as your name, email address and phone number—to identify your account and communicate about collections.",
      "Pickup requests store the address, selected area, materials and preferred schedule you enter. Collection and payment records store the final weight, fee and payment status needed to complete your request.",
    ],
  },
  {
    title: "How information is shared",
    paragraphs: [
      "Assigned operators can see the request details they need to carry out and record a collection. Recycling partners are represented through the centers recorded on recycling work; personal contact details are not published on the public website.",
      "We do not sell your personal information. Payment processing is handled by the configured payment provider, and card details are not stored by ECOBIN.",
    ],
  },
  {
    title: "Your choices and security",
    paragraphs: [
      "You can review and update your profile from your account. Access to the API is protected by signed tokens, and role-based rules limit which actions each account can perform.",
      "You may request removal of your account where no legal or operational record must be retained; collection and payment history may be kept where it is needed to complete or audit a service.",
    ],
  },
  {
    title: "Contact",
    paragraphs: [
      "For questions about this policy, use the public contact details listed in the site footer. We may update this page as the service evolves and will revise the date below when we do.",
    ],
  },
];

export default function PrivacyPolicyPage() {
  return <main className="py-section">
    <Container className="space-y-10">
      <PageHeading description="This policy explains what ECOBIN does with the information you share while using the collection service.">
        Privacy policy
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
