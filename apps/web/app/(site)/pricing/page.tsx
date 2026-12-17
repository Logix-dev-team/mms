import { Check } from "lucide-react";
import type { Metadata } from "next";
import { CallToAction, Heading, MainButton, PageTop, wide } from "@/components/site/parts";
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
    ask: "Do I need a card to try it?",
    answer:
      "No. Create an account and add your products. When you want a plan, tell us which one and we'll set it up with you.",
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
    ask: "Does any plan connect to Amazon or Noon?",
    answer: "Not yet. In every plan you add orders and ad results yourself.",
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
      <section className={cn(wide, "grid gap-x-20 gap-y-8 py-20 sm:py-28 lg:grid-cols-[2fr_3fr]")}>
        <Heading>About paying</Heading>
        <QuestionList questions={questions} />
      </section>
      <CallToAction />
    </main>
  );
}
