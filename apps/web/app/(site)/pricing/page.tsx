import { Check } from "lucide-react";
import type { Metadata } from "next";
import { CallToAction, Heading, MainButton, PageTop, wide } from "@/components/site/parts";
import { UsageCosts } from "@/components/site/new-features";
import { Plans } from "@/components/site/plans";
import { QuestionList } from "@/components/site/question-list";
import { inEveryPlan } from "@/lib/plans";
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
        title="Pay for the orders you handle"
        text="Orders, inventory, profit, advertising and reports are in every plan. They differ in how many orders, people and places they cover."
      >
        <div className="mt-8">
          <MainButton />
        </div>
      </PageTop>
      <section aria-label="Plans" className={wide}>
        <Plans />
        <div className="mt-10 flex flex-wrap gap-x-9 gap-y-3">
          <h2 className="font-semibold">In every plan</h2>
          <ul className="flex flex-wrap gap-x-7 gap-y-3 text-night/80">
            {inEveryPlan.map((text) => (
              <li key={text} className="flex items-center gap-2">
                <Check aria-hidden className="size-4.5 text-link" strokeWidth={2.5} /> {text}
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className={cn(wide, "pt-20 sm:pt-28")}>
        <UsageCosts />
      </section>
      <section className={cn(wide, "grid gap-x-20 gap-y-8 py-20 sm:py-28 lg:grid-cols-[2fr_3fr]")}>
        <Heading>About paying</Heading>
        <QuestionList questions={questions} />
      </section>
      <CallToAction />
    </main>
  );
}
