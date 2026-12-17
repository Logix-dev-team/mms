import type { Metadata } from "next";
import { CallToAction, Heading, PageTop, TextLink, wide } from "@/components/site/parts";
import { SetupSteps } from "@/components/site/setup-steps";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "How it works",
  description: "Set up a workspace, add your marketplaces and products, and invite your team. Then see what a normal day looks like.",
};

const day = [
  {
    title: "Orders come in",
    text: "Someone adds the orders from each marketplace. Their items leave stock as each one is saved.",
    feature: "orders",
    link: "About orders",
  },
  {
    title: "The warehouse packs",
    text: "Staff open the pending orders, pack them and mark them as shipped. They don't see costs or profit.",
    feature: "team",
    link: "About roles",
  },
  {
    title: "A SKU runs low",
    text: "The portal shows what to restock. You send units from the warehouse, and the marketplace marks them as received.",
    feature: "inventory",
    link: "About inventory",
  },
  {
    title: "You check the figures",
    text: "Revenue and profit are already up to date, because they come from the same orders. Add the day's ad results to see those too.",
    feature: "sales",
    link: "About sales and profit",
  },
];

export default function HowItWorksPage() {
  return (
    <main>
      <PageTop
        title="Set it up once, then work from one place"
        text="You need a list of your products and how many of each you have. There is nothing to install."
      />
      <section className={cn(wide, "pt-4 pb-20 sm:pb-28")}>
        <Heading>Set up in three steps</Heading>
        <SetupSteps />
      </section>
      <section className="border-y border-night/10 bg-mist">
        <div className={cn(wide, "py-20 sm:py-28")}>
          <Heading>A normal day after that</Heading>
          <ul className="mt-10 grid gap-x-16 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
            {day.map(({ title, text, feature, link }) => (
              <li key={title} className="max-w-md">
                <h3 className="text-xl font-semibold">{title}</h3>
                <p className="mt-2 text-night/75">{text}</p>
                <TextLink href={`/features/${feature}`}>{link}</TextLink>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className={cn(wide, "py-20 sm:py-28")}>
        <Heading>What it doesn&apos;t do yet</Heading>
        <p className="mt-5 max-w-xl text-lg text-night/75">
          Stoklix doesn&apos;t connect to your Amazon, Noon or Shopify account. You enter orders and ad results
          yourself, and it keeps everything else in step.
        </p>
      </section>
      <CallToAction />
    </main>
  );
}
