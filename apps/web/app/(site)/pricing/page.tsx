import type { Metadata } from "next";
import { ScrollIn } from "@/components/site/motion";
import { UsageCosts } from "@/components/site/new-features";
import { CallToAction, Eyebrow, Heading, PageTop, wide } from "@/components/site/parts";
import { PlanPicker } from "@/components/site/plan-picker";
import { ComparePlans } from "@/components/site/plans";
import { QuestionList } from "@/components/site/question-list";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Three plans from AED 99 a month, by how many orders and people you have.",
};

const questions = [
  {
    ask: "How do I start?",
    answer:
      "Book a 15-minute demo on WhatsApp. We show you Stoklix with your stores in mind, then set up your workspace and plan with you. No card needed.",
  },
  {
    ask: "What counts as an order?",
    answer: "Each order you add, from any marketplace, however many items it has.",
  },
  {
    ask: "What happens if I go over my orders?",
    answer: "Nothing stops working, and no order is refused. If it keeps happening, we'll talk about a bigger plan.",
  },
  {
    ask: "Does every plan connect to my stores?",
    answer:
      "Yes. Every plan can bring in orders from Amazon, Shopify, WordPress and your own website, and prices and stock from Noon. Ad results are still added by hand.",
  },
  {
    ask: "What will WhatsApp messages and the AI assistant cost?",
    answer:
      "When they are ready: WhatsApp messages are charged per message, based on Meta's price. The assistant has a free allowance every month, and you pay for extra use. Connecting your courier is free; you pay the courier directly.",
  },
];

export default function PricingPage() {
  return (
    <main>
      <PageTop
        center
        eyebrow="Pricing"
        title="Pay for the orders you handle"
        text="Orders, inventory, profit, advertising and reports are in every plan. They differ in how many orders, people and places they cover."
      />

      <section aria-label="Find your plan" className={cn(wide, "pb-24 sm:pb-32")}>
        <ScrollIn from="grow">
          <PlanPicker />
        </ScrollIn>
      </section>

      <section id="compare" className={cn(wide, "scroll-mt-24 pb-24 sm:pb-32")}>
        <div className="mb-10 text-center">
          <Eyebrow>Side by side</Eyebrow>
          <Heading className="mx-auto mt-5">Compare the plans</Heading>
        </div>
        <ScrollIn>
          <ComparePlans />
        </ScrollIn>
      </section>

      <section className={cn(wide, "pb-24 sm:pb-32")}>
        <ScrollIn>
          <UsageCosts />
        </ScrollIn>
      </section>

      <section className={cn(wide, "grid gap-x-20 gap-y-8 pb-24 sm:pb-32 lg:grid-cols-[2fr_3fr]")}>
        <div>
          <Eyebrow>Questions</Eyebrow>
          <Heading className="mt-5">About paying</Heading>
        </div>
        <QuestionList questions={questions} />
      </section>
      <CallToAction />
    </main>
  );
}
