import type { Metadata } from "next";
import { CallToAction, Heading, PageTop, TextLink, wide } from "@/components/site/parts";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "About us",
  description: "Stoklix is made by Logix Contact, a software company in Dubai, for people who sell in more than one place.",
};

const beliefs = [
  {
    title: "A figure you can check",
    text: "Every unit that moves has a reason and a date, and the stock history keeps both.",
  },
  {
    title: "Say what is missing",
    text: "When some sales have no cost, the profit page says so. When we don't connect to a marketplace yet, our website says so.",
  },
  {
    title: "The past stays put",
    text: "A sale keeps the price and cost of its day. Changing a price tomorrow doesn't rewrite last month.",
  },
  {
    title: "Only what each person needs",
    text: "Someone who packs orders doesn't need your margins, so they are never sent to that person's screen.",
  },
];

export default function AboutPage() {
  return (
    <main>
      <PageTop
        title="Made in Dubai for people who sell in more than one place"
        text="Stoklix is a product of Logix Contact, a software company in Dubai."
      />
      <section className={cn(wide, "grid gap-x-20 gap-y-8 pb-20 sm:pb-28 lg:grid-cols-[2fr_3fr]")}>
        <Heading>The problem we work on</Heading>
        <div className="max-w-2xl space-y-5 text-lg text-night/80">
          <p>
            Sell on Amazon, on Noon and on your own website, and you have three stock counts, three lists of orders and
            three ideas of how the month went. The warehouse has a fourth.
          </p>
          <p>
            Stoklix puts them in one place. An order takes its items out of stock, adds to revenue and counts towards
            profit, so the numbers agree because they all start from the same order.
          </p>
        </div>
      </section>
      <section className="border-y border-night/10 bg-mist">
        <div className={cn(wide, "py-20 sm:py-28")}>
          <Heading>What we hold ourselves to</Heading>
          <dl className="mt-12 grid gap-x-20 gap-y-12 sm:grid-cols-2">
            {beliefs.map(({ title, text }) => (
              <div key={title} className="max-w-md">
                <dt className="text-xl font-semibold">{title}</dt>
                <dd className="mt-2 text-night/75">{text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <section className={cn(wide, "py-20 sm:py-28")}>
        <Heading>Tell us what it can&apos;t do yet</Heading>
        <p className="mt-5 max-w-xl text-lg text-night/75">
          What you need in your own business is the best guide to what we should build next.
        </p>
        <TextLink href="/contact">Talk to us</TextLink>
      </section>
      <CallToAction />
    </main>
  );
}
