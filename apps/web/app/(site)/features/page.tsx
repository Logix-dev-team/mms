import type { Metadata } from "next";
import { CallToAction, FeatureLinks, PageTop, Stage, wide } from "@/components/site/parts";
import { cn } from "@/lib/utils";
import { features } from "@/lib/site";

export const metadata: Metadata = {
  title: "Features",
  description:
    "Orders, inventory, profit, advertising, reports and team roles for marketplace sellers, in one portal, with dispatch, WhatsApp messages and an AI assistant coming soon.",
};

export default function FeaturesPage() {
  return (
    <main>
      <PageTop
        title="Everything you need between stock and profit"
        text="Each part uses the same products and the same stock, so you never copy a number from one sheet to another."
      />
      <section className={cn(wide, "pb-20 sm:pb-28")}>
        <FeatureLinks features={features} />
        <div className="mt-6">
          <Stage shot="inventory" label="Inventory" />
        </div>
      </section>
      <CallToAction />
    </main>
  );
}
