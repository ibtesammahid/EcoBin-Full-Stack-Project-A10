"use client";

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

const questions = [
  {
    value: "what",
    question: "What can ECOBIN collect?",
    answer: "Active waste categories list the accepted materials, example items and the price per kilogram. Choose a category when you arrange a pickup so the operator knows what to expect.",
  },
  {
    value: "areas",
    question: "Where is pickup available?",
    answer: "Pickup is offered in the active service areas shown on the home page. Your pickup address must be inside one of these areas.",
  },
  {
    value: "payment",
    question: "When do I pay?",
    answer: "After collection, the operator records the final weight. You review the resulting fee and complete payment before the request is finished.",
  },
  {
    value: "recycling",
    question: "What happens to collected materials?",
    answer: "Operators record recycling details for collected items and route them to a registered recycling center so materials are recovered responsibly.",
  },
];

export function PublicFaq() {
  return (
    <Accordion className="w-full divide-y divide-border/80 rounded-2xl border border-border/80 bg-white px-5 shadow-sm shadow-black/[0.02] sm:px-6">
      {questions.map(({ value, question, answer }) => (
        <AccordionItem key={value} value={value} className="border-b-0 last:border-b-0">
          <AccordionTrigger className="py-5 text-left font-heading text-base font-semibold text-heading hover:no-underline sm:text-lg">
            {question}
          </AccordionTrigger>
          <AccordionContent className="pb-1 text-sm leading-7 text-muted-foreground sm:text-[15px]">
            {answer}
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}

