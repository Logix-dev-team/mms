import type { Metadata } from "next";
import { FeatureBento, FeatureGrid } from "@/components/site/feature-cards";
import { ScrollIn } from "@/components/site/motion";
import { ProductTour } from "@/components/site/hero";
import { CallToAction, Eyebrow, Heading, PageTop, TopButtons, wide } from "@/components/site/parts";
import { features } from "@/lib/site";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Features",
  description:
    "Orders, inventory, profit, advertising, reports and team roles for marketplace sellers, in one portal, with dispatch, WhatsApp messages and an AI assistant coming soon.",
};

export default function FeaturesPage() {
  return (
    <main>
      <PageTop
        center
        eyebrow="Features"
        title="Everything you need between stock and profit"
        text="Each part uses the same products and the same stock, so you never copy a number from one sheet to another."
      >
        <TopButtons second={{ href: "/pricing", label: "See pricing" }} />
      </PageTop>

      <section aria-labelledby="today" className={cn(wide, "pb-24 sm:pb-32")}>
        <h2 id="today" className="sr-only">
          In the portal today
        </h2>
        <ScrollIn>
          <FeatureBento />
        </ScrollIn>
      </section>

      <section className={cn(wide, "pb-24 sm:pb-32")}>
        <div className="mx-auto max-w-3xl text-center">
          <Eyebrow>One portal</Eyebrow>
          <Heading className="mx-auto mt-5">All of it on the same screen</Heading>
          <p className="mx-auto mt-5 max-w-xl text-lg text-night/65">
            Stock, orders, profit and ads sit side by side, so a sale on one store shows up everywhere at once. Try it below: it is a working copy.
          </p>
        </div>
        <ScrollIn className="mx-auto mt-12 max-w-6xl">
          <ProductTour />
        </ScrollIn>
      </section>

      <section className={cn(wide, "pb-24 sm:pb-32")}>
        <div className="mb-10 flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
          <div>
            <Eyebrow>Coming next</Eyebrow>
            <Heading className="mt-5">Ship it, message it, ask about it</Heading>
          </div>
          <p className="max-w-md text-lg text-night/65">
            Not in the portal yet. Each page shows how it will work, so you can tell us what you need.
          </p>
        </div>
        <ScrollIn>
          <FeatureGrid list={features.filter((f) => f.soon)} />
        </ScrollIn>
      </section>

      <CallToAction />
    </main>
  );
}
