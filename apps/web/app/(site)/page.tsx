import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ArrowDownToLine, Check, Eye, Megaphone, MessageCircle, MessagesSquare, Sparkles, Truck } from "lucide-react";
import { AdsCloseUp, MonthsCloseUp, OrdersCloseUp, ProfitCloseUp } from "@/components/site/close-ups";
import { HeroTop, ProductTour } from "@/components/site/hero";
import { OrdersScene } from "@/components/site/orders-scene";
import { Reveal, ScrollIn, ScrollWords, Spotlight } from "@/components/site/motion";
import { FeatureTabs, type FeatureTab } from "@/components/site/feature-tabs";
import { Hub } from "@/components/site/hub";
import { AiChat, DispatchFlow, PhoneChat, SoonTag, UsageCosts } from "@/components/site/new-features";
import { CallToAction, Eyebrow, Heading, TextLink, wide } from "@/components/site/parts";
import { PlanPicker } from "@/components/site/plan-picker";
import { QuestionList } from "@/components/site/question-list";
import { RolePreview } from "@/components/site/role-preview";
import { SetupSteps } from "@/components/site/setup-steps";
import { StockTable } from "@/components/site/stock-table";
import { WeekScene } from "@/components/site/week-scene";
import { firstQuestions } from "@/lib/questions";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: { absolute: "Stoklix: stock, orders and profit for marketplace sellers" },
  description:
    "Keep one stock count across Amazon, Noon, Shopify, your website and your warehouse. Track orders, profit and advertising, with a role for everyone on the team. Dispatch, WhatsApp messages and an AI assistant are coming soon.",
};

const connectionPoints = [
  { icon: ArrowDownToLine, title: "Orders on their own", text: "No copying orders by hand. Each one takes its items out of stock." },
  { icon: Eye, title: "Your stores stay yours", text: "Stoklix reads your stores. Listings, prices and stock there stay as they are." },
];

/** Connections that are planned, shown under the ones that work today. */
const comingConnections = [
  { icon: MessageCircle, label: "WhatsApp", tint: "text-[#25d366]" },
  { icon: MessagesSquare, label: "Instagram and Facebook chats", tint: "text-[#c79bff]" },
  { icon: Truck, label: "Your courier, free", tint: "text-[#ffb35c]" },
  { icon: Megaphone, label: "Meta ad spend", tint: "text-[#9db0ff]" },
  { icon: Sparkles, label: "AI assistant", tint: "text-[#ff9a5c]" },
];

const parts: FeatureTab[] = [
  {
    title: "One list of orders",
    text: "Add an order once. Its items leave stock, and you follow it from pending to delivered.",
    link: "More about orders",
    slug: "orders",
    detail: <OrdersCloseUp />,
  },
  {
    title: "Profit, not just sales",
    text: "Each marketplace's revenue beside what its goods cost you.",
    link: "More about profit",
    slug: "sales",
    detail: <ProfitCloseUp />,
  },
  {
    title: "Ads that earn their budget",
    text: "Enter what each campaign spent and sold. Green ones reach the target you set.",
    link: "More about advertising",
    slug: "advertising",
    detail: <AdsCloseUp />,
  },
  {
    title: "Growth you can explain",
    text: "Twelve months of revenue, the products behind it, and files for your accountant.",
    link: "More about reports",
    slug: "reports",
    detail: <MonthsCloseUp />,
  },
];

/** A planned feature: what it does on one side, a sample of it on the other. */
function NewFeature({
  eyebrow,
  title,
  text,
  points,
  note,
  link,
  visual,
  flip,
}: {
  eyebrow: string;
  title: string;
  text: string;
  points: string[];
  note?: string;
  link: string;
  visual: ReactNode;
  flip?: boolean;
}) {
  return (
    <section className={cn(wide, "grid items-center gap-x-20 gap-y-14 pb-28 sm:pb-40 lg:grid-cols-2")}>
      <div className={cn(flip && "lg:order-2")}>
        <div className="flex flex-wrap items-center gap-3">
          <Eyebrow>{eyebrow}</Eyebrow>
          <Reveal>
            <SoonTag />
          </Reveal>
        </div>
        <Heading className="mt-5">{title}</Heading>
        <Reveal>
          <p className="mt-5 max-w-lg text-lg text-night/65">{text}</p>
          <ul className="mt-7 max-w-lg space-y-3">
            {points.map((point) => (
              <li key={point} className="flex gap-3">
                <Check aria-hidden className="mt-1 size-4.5 shrink-0 text-beam" strokeWidth={2.5} />
                {point}
              </li>
            ))}
          </ul>
          {note && <p className="mt-6 max-w-lg text-[15px] text-night/50">{note}</p>}
          <TextLink href={link}>See how it will work</TextLink>
        </Reveal>
      </div>
      <ScrollIn from={flip ? "left" : "right"}>{visual}</ScrollIn>
    </section>
  );
}

export default function HomePage() {
  return (
    <main>
      <section className="relative isolate overflow-hidden">
        {/* One soft light from above; the product does the talking. */}
        <div
          aria-hidden
          className="absolute -top-72 left-1/2 -z-10 h-[36rem] w-[64rem] max-w-[180%] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(255_106_19/0.16),transparent)]"
        />
        <div className={cn(wide, "pt-12 sm:pt-14")}>
          <Reveal>
            <HeroTop />
          </Reveal>
          <Reveal delay={0.15} className="mx-auto mt-12 max-w-6xl sm:mt-14">
            <ProductTour />
          </Reveal>
        </div>
      </section>

      <OrdersScene />

      <section className={cn(wide, "pt-24 pb-20 sm:pt-32 sm:pb-28")}>
        <div className="mx-auto max-w-3xl text-center">
          <Heading>Find out on Tuesday, not on Sunday</Heading>
          <p className="mx-auto mt-5 max-w-xl text-lg text-night/70">
            The same week, twice. 20 knives on Amazon, counted in a spreadsheet and in Stoklix.
          </p>
        </div>
        <div className="mx-auto mt-10 max-w-5xl sm:mt-12">
          <ScrollIn><WeekScene /></ScrollIn>
        </div>
      </section>

      <section className={cn(wide, "pb-28 sm:pb-40")}>
        <div className="grid items-end gap-x-16 gap-y-5 lg:grid-cols-2">
          <div>
            <Eyebrow>Inventory</Eyebrow>
            <Heading className="mt-5">See what is running out, and where you have more</Heading>
          </div>
          <p className="max-w-lg text-lg text-night/70">
            The same SKU often sits in four places. Stoklix puts them on one row, marks what is low, and keeps units you
            move between places in the count until they arrive.
          </p>
        </div>
        <div className="mt-10 sm:mt-12">
          <ScrollIn><StockTable /></ScrollIn>
        </div>
        <TextLink href="/features/inventory">More about inventory</TextLink>
      </section>

      <section className={cn(wide, "pb-28 sm:pb-40")}>
        <ScrollIn from="grow">
        <Spotlight className="grid items-center gap-x-12 gap-y-14 overflow-hidden rounded-[2rem] bg-gradient-to-b from-mist to-[#0a0c13] px-6 py-14 sm:px-12 sm:py-16 lg:grid-cols-2 lg:px-16">
          <div>
            <Eyebrow className="bg-white">Connections</Eyebrow>
            <Heading className="mt-5">Your stores, couriers and chats, wired together</Heading>
            <p className="mt-5 max-w-lg text-lg text-night/70">
              Today, orders from Amazon, Shopify, WordPress and your own website come in every ten minutes and leave
              stock, and Noon brings its prices and stock by SKU. Next come your courier, your WhatsApp and Meta, and an
              assistant that reads it all.
            </p>
            <ul className="mt-8 grid max-w-lg gap-6 sm:grid-cols-2">
              {connectionPoints.map(({ icon: Icon, title, text }) => (
                <li key={title}>
                  <span className="grid size-10 place-items-center rounded-xl border border-glass/10 bg-glass/[0.04] text-[#ff9a5c]">
                    <Icon aria-hidden className="size-5" />
                  </span>
                  <h3 className="mt-3 font-semibold">{title}</h3>
                  <p className="mt-1 text-[15px] text-night/70">{text}</p>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <Hub />
            <p className="mt-6 text-center text-[15px] text-night/60">Point at a store, or tap it, to see what Stoklix reads.</p>
          </div>
          {/* What will plug into the same hub. */}
          <div className="border-t border-glass/[0.07] pt-8 lg:col-span-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <SoonTag />
              <span className="text-[15px] text-night/60">Plugging in next</span>
            </div>
            <Reveal>
              <ul className="mt-5 flex flex-wrap gap-3">
                {comingConnections.map(({ icon: Icon, label, tint }) => (
                  <li
                    key={label}
                    className="flex items-center gap-2.5 rounded-full border border-dashed border-glass/15 bg-glass/[0.02] px-4 py-2 text-[15px] font-medium"
                  >
                    <Icon aria-hidden className={cn("size-4.5", tint)} />
                    {label}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </Spotlight>
        </ScrollIn>
      </section>

      <section id="coming" className={cn(wide, "pb-24 text-center sm:pb-32")}>
        <Eyebrow>Coming next</Eyebrow>
        <Heading className="mx-auto mt-5">More than stock. Run the whole business here.</Heading>
        <ScrollWords
          className="mx-auto mt-6 max-w-3xl text-[clamp(1.25rem,2.6vw,1.9rem)] leading-snug font-medium text-night"
          text="Orders already land in Stoklix. Next, you'll ship them, keep customers updated on WhatsApp, and have an assistant watch it all for you."
        />
      </section>

      <NewFeature
        eyebrow="Dispatch and tracking"
        title="From new order to the customer's door"
        text="Every order goes through the same steps, whichever store it came from. Book your courier from the order, add the tracking number once, and give customers a page with your logo to follow it."
        points={[
          "Confirm, pack and ship from one list",
          "Your courier connected for free; you pay the courier directly",
          "A tracking page with your name on it",
          "Cash on delivery: see what the courier still owes you",
        ]}
        link="/features/dispatch"
        visual={<DispatchFlow />}
      />
      <NewFeature
        flip
        eyebrow="WhatsApp"
        title="Tell customers where their order is, before they ask"
        text="Stoklix sends WhatsApp messages from your own business number when an order comes in, ships and arrives. You choose the steps and write the words, in English or Arabic."
        points={[
          "Cash orders confirmed with one tap, before you pay a courier",
          "Shipped, out for delivery and delivered, each on its own",
          "One inbox for WhatsApp, Instagram and Facebook chats",
          "Turn a chat into an order, and its items leave stock",
        ]}
        note="For orders from your website, Shopify and WordPress. Amazon and Noon don't allow messaging their buyers. Messages are charged per message, based on Meta's price."
        link="/features/whatsapp"
        visual={<PhoneChat />}
      />
      <NewFeature
        eyebrow="AI assistant"
        title="Ask your business anything"
        text="The assistant reads the same stock, orders and profit you see, and answers in plain words. It suggests what to restock, move or stop paying for. You decide."
        points={[
          "A morning briefing, in the portal or on WhatsApp",
          "Restock forecasts from how fast each place sells",
          "Replies to customers drafted from real stock",
          "Only sees what your role is allowed to see",
        ]}
        note="A free allowance every month, then you pay for what you use."
        link="/features/assistant"
        visual={<AiChat />}
      />

      <section className={cn(wide, "pb-28 sm:pb-40")}>
        <div className="text-center">
          <Eyebrow>After the sale</Eyebrow>
          <Heading className="mx-auto mt-5">Everything that happens after the sale</Heading>
        </div>
        <div className="mt-10 sm:mt-14">
          <ScrollIn><FeatureTabs tabs={parts} /></ScrollIn>
        </div>
        <p className="mt-6 text-[15px] text-night/70">The figures on this page are from a sample shop.</p>
      </section>

      <section className={cn(wide, "grid items-center gap-x-20 gap-y-12 pb-28 sm:pb-40 lg:grid-cols-2")}>
        <div>
          <Eyebrow>Team</Eyebrow>
          <Heading className="mt-5">Let staff pack orders without seeing your margins</Heading>
          <p className="mt-5 max-w-lg text-lg text-night/70">
            Give everyone a role. Start with the five that are ready, or make your own from twelve permissions. What a
            role can&apos;t see isn&apos;t sent to their screen at all.
          </p>
          <TextLink href="/features/team">What each role can do</TextLink>
        </div>
        <ScrollIn from="right">
          <Spotlight className="overflow-hidden rounded-[2rem] bg-gradient-to-b from-mist to-[#0a0c13] p-4 sm:p-10">
            <div aria-hidden className="glow absolute inset-0 -z-10 opacity-40" />
            <RolePreview />
          </Spotlight>
        </ScrollIn>
      </section>

      <section className={cn(wide, "pb-28 sm:pb-40")}>
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-2">
          <div>
            <Eyebrow>Getting started</Eyebrow>
            <Heading className="mt-5">Set up in three steps</Heading>
          </div>
          <TextLink href="/how-it-works">See a normal day with it</TextLink>
        </div>
        <Reveal><SetupSteps /></Reveal>
      </section>

      <section className="relative isolate">
        <div aria-hidden className="glow absolute inset-0 -z-10 opacity-80" />
        <div className={cn(wide, "py-28 sm:py-40")}>
          <div className="text-center">
            <Eyebrow className="bg-white">Pricing</Eyebrow>
            <Heading className="mx-auto mt-5">A price that follows your orders</Heading>
            <p className="mx-auto mt-5 max-w-xl text-lg text-night/70">
              Orders, inventory, profit, advertising and reports are in every plan. You pay more as your orders and your
              team grow.
            </p>
          </div>
          <div className="mt-10 sm:mt-14">
            <ScrollIn from="grow"><PlanPicker /></ScrollIn>
          </div>
          <div className="text-center">
            <TextLink href="/pricing">Compare the plans</TextLink>
          </div>
          <Reveal className="mt-20 sm:mt-24">
            <UsageCosts />
          </Reveal>
        </div>
      </section>

      <section className={cn(wide, "grid gap-x-20 gap-y-8 py-28 sm:py-40 lg:grid-cols-[2fr_3fr]")}>
        <div>
          <Eyebrow>FAQs</Eyebrow>
          <Heading className="mt-5">Before you book a demo</Heading>
          <TextLink href="/questions">All FAQs</TextLink>
        </div>
        <Reveal><QuestionList questions={firstQuestions} /></Reveal>
      </section>

      <CallToAction />
    </main>
  );
}
