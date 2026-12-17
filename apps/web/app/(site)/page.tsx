import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ChannelLogo } from "@/components/channel";
import { AdsCloseUp, MonthsCloseUp, OrdersCloseUp, ProfitCloseUp } from "@/components/site/close-ups";
import { CallToAction, Heading, MainButton, SecondButton, Stage, TextLink, wide } from "@/components/site/parts";
import { Plans } from "@/components/site/plans";
import { QuestionList } from "@/components/site/question-list";
import { RolePreview } from "@/components/site/role-preview";
import { SetupSteps } from "@/components/site/setup-steps";
import { StockTable } from "@/components/site/stock-table";
import { firstQuestions } from "@/lib/questions";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: { absolute: "Stoklix: stock, orders and profit for marketplace sellers" },
  description:
    "Keep one stock count across Amazon, Noon, Shopify, your website and your warehouse. Track orders, profit and advertising, with a role for everyone on the team.",
};

const places = [
  ["amazon", "Amazon"],
  ["noon", "Noon"],
  ["shopify", "Shopify"],
  ["website", "Your website"],
  ["warehouse", "Your warehouse"],
] as const;

const parts: { title: string; text: string; link: string; slug: string; wide?: boolean; detail: ReactNode }[] = [
  {
    title: "One list of orders",
    text: "Add an order once. Its items leave stock, and you follow it from pending to delivered.",
    link: "More about orders",
    slug: "orders",
    wide: true,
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
    wide: true,
    detail: <MonthsCloseUp />,
  },
];

export default function HomePage() {
  return (
    <main>
      <section className={cn(wide, "pt-12 sm:pt-20")}>
        <div className="grid items-end gap-x-16 gap-y-8 lg:grid-cols-[7fr_5fr]">
          <h1 className="font-display text-[clamp(2.75rem,6vw,5rem)] leading-none">
            Every marketplace. One stock count.
          </h1>
          <div className="lg:pb-1.5">
            <p className="max-w-lg text-lg leading-relaxed text-night/75 sm:text-xl">
              Stoklix keeps the stock, orders and profit of your Amazon, Noon, Shopify and website sales together, so you
              know what to restock and what you earn.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <MainButton />
              <SecondButton href="/features">See the features</SecondButton>
            </div>
          </div>
        </div>
        <div className="mt-12 sm:mt-16">
          <Stage shot="sales" label="Sales & Revenue" priority />
        </div>
        <div className="mt-10 flex flex-wrap items-center gap-x-9 gap-y-4 font-medium">
          <p className="w-full text-night/75 lg:mr-auto lg:w-auto">Everywhere you sell or keep stock</p>
          {places.map(([channel, name]) => (
            <span key={name} className="flex items-center gap-2.5">
              <ChannelLogo channel={channel} className="size-7" /> {name}
            </span>
          ))}
        </div>
      </section>

      <section className={cn(wide, "py-20 sm:py-32")}>
        <div className="grid items-end gap-x-16 gap-y-5 lg:grid-cols-2">
          <Heading>See what is running out, and where you have more</Heading>
          <p className="max-w-lg text-lg text-night/75">
            The same SKU often sits in four places. Stoklix puts them on one row, marks what is low, and keeps units you
            move between places in the count until they arrive.
          </p>
        </div>
        <div className="mt-10 sm:mt-12">
          <StockTable />
        </div>
        <TextLink href="/features/inventory">More about inventory</TextLink>
      </section>

      <section className="border-y border-night/10 bg-mist">
        <div className={cn(wide, "py-20 sm:py-32")}>
          <Heading>Everything that happens after the sale</Heading>
          <div className="mt-10 grid grid-cols-1 gap-5 sm:mt-12 lg:grid-cols-12">
            {parts.map(({ title, text, link, slug, wide, detail }) => (
              <section
                key={slug}
                className={cn(
                  "flex flex-col rounded-2xl border border-night/12 bg-white p-5 sm:p-8",
                  wide ? "lg:col-span-7" : "lg:col-span-5",
                )}
              >
                <h3 className="text-2xl font-semibold tracking-tight">{title}</h3>
                <p className="mt-2 mb-7 max-w-md text-night/75">{text}</p>
                {detail}
                <div className="mt-auto">
                  <TextLink href={`/features/${slug}`}>{link}</TextLink>
                </div>
              </section>
            ))}
          </div>
          <p className="mt-6 text-[15px] text-night/75">The figures on this page are from a sample shop.</p>
        </div>
      </section>

      <section className={cn(wide, "grid items-center gap-x-24 gap-y-12 py-20 sm:py-32 lg:grid-cols-2")}>
        <div>
          <Heading>Let staff pack orders without seeing your margins</Heading>
          <p className="mt-5 max-w-lg text-lg text-night/75">
            Give everyone a role. Start with the five that are ready, or make your own from twelve permissions. What a
            role can&apos;t see isn&apos;t sent to their screen at all.
          </p>
          <TextLink href="/features/team">What each role can do</TextLink>
        </div>
        <RolePreview />
      </section>

      <section className={cn(wide, "pb-20 sm:pb-32")}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-10">
          <Heading>Set up in three steps</Heading>
          <TextLink href="/how-it-works">See a normal day with it</TextLink>
        </div>
        <SetupSteps />
      </section>

      <section className="border-y border-night/10 bg-mist">
        <div className={cn(wide, "py-20 sm:py-32")}>
          <div className="grid items-end gap-x-16 gap-y-5 lg:grid-cols-2">
            <Heading>A price that follows your orders</Heading>
            <p className="max-w-lg text-lg text-night/75">
              Orders, inventory, profit, advertising and reports are in every plan. You pay more as your orders and your team grow.
            </p>
          </div>
          <div className="mt-10 sm:mt-12">
            <Plans brief />
          </div>
          <TextLink href="/pricing">Compare the plans</TextLink>
        </div>
      </section>

      <section className={cn(wide, "grid gap-x-20 gap-y-8 py-20 sm:py-32 lg:grid-cols-[2fr_3fr]")}>
        <div>
          <Heading>Before you sign up</Heading>
          <TextLink href="/questions">All questions</TextLink>
        </div>
        <QuestionList questions={firstQuestions} />
      </section>

      <CallToAction />
    </main>
  );
}
