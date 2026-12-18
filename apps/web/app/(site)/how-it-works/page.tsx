import { Check, Eye, PenLine } from "lucide-react";
import type { Metadata } from "next";
import { ChannelLogo } from "@/components/channel";
import { DayTimeline } from "@/components/site/day-timeline";
import { ScrollIn, Spotlight } from "@/components/site/motion";
import { CallToAction, Eyebrow, Heading, PageTop, TopButtons, wide } from "@/components/site/parts";
import { SetupSteps } from "@/components/site/setup-steps";
import type { Channel } from "@/lib/types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "How it works",
  description:
    "Set up a workspace, connect your stores and invite your team. Orders from Amazon, Shopify, WordPress and your website then come in on their own.",
};

/** What Stoklix brings in by itself, as the FAQs describe it. */
const comesIn: { channel: Channel; text: string }[] = [
  { channel: "amazon", text: "Amazon orders, every ten minutes" },
  { channel: "shopify", text: "Shopify orders, and products with prices and stock" },
  { channel: "wordpress", text: "WooCommerce orders, and products with prices and stock" },
  { channel: "website", text: "Your website's orders, and products with prices and stock" },
  { channel: "noon", text: "Noon prices and stock, for the SKUs you give it" },
];

const youAdd = [
  "Noon orders, in a few taps each",
  "Your ad results for the day, to see spend next to sales",
  "Opening stock for a warehouse or a store that isn't connected",
  "Each product's unit cost, so gross profit is right",
];

export default function HowItWorksPage() {
  return (
    <main>
      <PageTop
        center
        eyebrow="How it works"
        title="Set it up once, then work from one place"
        text="You need your stores, or a list of your products and how many of each you have. There is nothing to install."
      >
        <TopButtons second={{ href: "/features", label: "See the features" }} />
      </PageTop>

      <section className={cn(wide, "pb-24 sm:pb-32")}>
        <Eyebrow>Getting started</Eyebrow>
        <Heading className="mt-5">Set up in three steps</Heading>
        <SetupSteps />
      </section>

      <section className={cn(wide, "pb-24 sm:pb-32")}>
        <div className="mx-auto max-w-3xl text-center">
          <Eyebrow>Connections</Eyebrow>
          <Heading className="mx-auto mt-5">What comes in by itself, and what you add</Heading>
          <p className="mx-auto mt-5 max-w-xl text-lg text-night/65">
            Stoklix only reads your stores. Your listings, prices and stock there stay exactly as they are.
          </p>
        </div>
        <ScrollIn className="mt-12">
          <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
            <Spotlight className="rounded-[1.6rem] bg-gradient-to-b from-mist to-[#0a0c13] p-6 sm:p-8">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl border border-leaf/25 bg-leaf/10 text-leaf">
                  <Eye aria-hidden className="size-5" />
                </span>
                <h3 className="text-xl font-semibold">Comes in on its own</h3>
              </div>
              <ul className="mt-6 space-y-2.5">
                {comesIn.map(({ channel, text }) => (
                  <li key={channel} className="flex items-center gap-3 rounded-xl border border-glass/[0.06] bg-glass/[0.03] px-3.5 py-3">
                    <ChannelLogo channel={channel} className="size-7" />
                    <span className="text-[15px]">{text}</span>
                  </li>
                ))}
              </ul>
            </Spotlight>
            <Spotlight className="rounded-[1.6rem] bg-gradient-to-b from-mist to-[#0a0c13] p-6 sm:p-8">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl border border-beam/30 bg-beam/10 text-[#ff9a5c]">
                  <PenLine aria-hidden className="size-5" />
                </span>
                <h3 className="text-xl font-semibold">You add</h3>
              </div>
              <ul className="mt-6 space-y-2.5">
                {youAdd.map((text) => (
                  <li key={text} className="flex items-center gap-3 rounded-xl border border-glass/[0.06] bg-glass/[0.03] px-3.5 py-3">
                    <Check aria-hidden className="size-5 shrink-0 text-[#ff9a5c]" strokeWidth={2.5} />
                    <span className="text-[15px]">{text}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-[15px] text-night/55">
                Everything else, stock across every place, profit and reports, follows from these.
              </p>
            </Spotlight>
          </div>
        </ScrollIn>
      </section>

      <section className={cn(wide, "pb-24 sm:pb-32")}>
        <div className="mx-auto mb-14 max-w-3xl text-center">
          <Eyebrow>A normal day</Eyebrow>
          <Heading className="mx-auto mt-5">What a day looks like after that</Heading>
        </div>
        <DayTimeline />
      </section>

      <CallToAction />
    </main>
  );
}
