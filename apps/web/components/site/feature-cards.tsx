import {
  BarChart3,
  Boxes,
  ClipboardList,
  type LucideIcon,
  Megaphone,
  MessageCircle,
  Sparkles,
  TrendingUp,
  Truck,
  Users,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ChannelLogo } from "@/components/channel";
import { type Feature, features } from "@/lib/site";
import type { Channel } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Spotlight } from "./motion";
import { SoonTag } from "./new-features";

export const featureIcons: Record<string, LucideIcon> = {
  orders: ClipboardList,
  inventory: Boxes,
  sales: TrendingUp,
  advertising: Megaphone,
  reports: BarChart3,
  team: Users,
  dispatch: Truck,
  whatsapp: MessageCircle,
  assistant: Sparkles,
};

/** The stores Stoklix connects to today, as the FAQs describe them. */
const stores: { channel: Channel; name: string; what: string }[] = [
  { channel: "amazon", name: "Amazon", what: "Orders" },
  { channel: "shopify", name: "Shopify", what: "Orders and products" },
  { channel: "wordpress", name: "WordPress", what: "Orders and products" },
  { channel: "website", name: "Your website", what: "Orders and products" },
  { channel: "noon", name: "Noon", what: "Prices and stock" },
  { channel: "warehouse", name: "Your warehouse", what: "Stock you keep" },
];

/** A small drawing of what each feature does. It repeats the words next to it, so screen readers skip it. */
const pictures: Record<string, ReactNode> = {
  orders: (
    <div className="space-y-2">
      {(
        [
          ["amazon", "Chef Knife 20 cm", "Pending", "bg-[#ffd47a]/15 text-[#ffd47a]"],
          ["website", "LED Desk Lamp", "Shipped", "bg-[#9db0ff]/15 text-[#9db0ff]"],
          ["noon", "Cast Iron Skillet", "Delivered", "bg-leaf/15 text-leaf"],
        ] as const
      ).map(([c, name, status, tone]) => (
        <div key={name} className="flex items-center gap-2.5 rounded-xl border border-glass/[0.06] bg-glass/[0.03] px-3 py-2 text-[13px]">
          <ChannelLogo channel={c} className="size-5" />
          <span className="min-w-0 flex-1 truncate text-night/80">{name}</span>
          <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", tone)}>{status}</span>
        </div>
      ))}
    </div>
  ),
  inventory: (
    <div className="space-y-2.5">
      {(
        [
          ["amazon", 60, "bg-glass/40"],
          ["noon", 12, "bg-[#ffd47a]"],
          ["website", 0, "bg-[#ff7a66]"],
          ["warehouse", 554, "bg-leaf"],
        ] as const
      ).map(([c, n, tone]) => (
        <div key={c} className="flex items-center gap-2.5 text-[12px]">
          <ChannelLogo channel={c} className="size-4.5" />
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-glass/[0.07]">
            <span className={cn("block h-full rounded-full", tone)} style={{ width: `${Math.max(3, Math.min(100, (n / 120) * 100))}%` }} />
          </span>
          <span className="w-8 text-right text-night/60 tabular-nums">{n}</span>
        </div>
      ))}
    </div>
  ),
  sales: (
    <div className="flex h-20 items-end gap-1.5">
      {[34, 42, 38, 51, 47, 60, 58, 72, 69, 84].map((h, i) => (
        <span key={i} className={cn("flex-1 rounded-t-[3px]", i === 9 ? "bg-beam" : "bg-glass/15")} style={{ height: `${h}%` }} />
      ))}
    </div>
  ),
  advertising: (
    <div>
      <div className="flex justify-between text-[12px] text-night/60">
        <span>Monthly budget</span>
        <span className="tabular-nums">68% spent</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-glass/[0.07]">
        <span className="block h-full w-[68%] rounded-full bg-gradient-to-r from-[#ff8a3d] to-beam" />
      </div>
      <div className="mt-3 flex gap-2 text-[11px] font-semibold">
        <span className="rounded-full bg-glass/[0.06] px-2 py-0.5 text-night/70">ROAS</span>
        <span className="rounded-full bg-glass/[0.06] px-2 py-0.5 text-night/70">ACOS</span>
        <span className="rounded-full bg-glass/[0.06] px-2 py-0.5 text-night/70">Spend</span>
      </div>
    </div>
  ),
  reports: (
    <div className="flex h-20 items-end gap-2">
      {["J", "A", "S", "O", "N", "D"].map((m, i) => (
        <span key={m} className="flex flex-1 flex-col items-center gap-1.5">
          <span className="w-full rounded-t-[3px] bg-glass/15" style={{ height: `${28 + i * 9}px` }} />
          <span className="text-[10px] text-night/45">{m}</span>
        </span>
      ))}
    </div>
  ),
  team: (
    <div className="flex flex-wrap gap-2 text-[12px] font-semibold">
      {[
        ["Owner", "Sees everything"],
        ["Packer", "No costs or profit"],
        ["Accountant", "Reports only"],
      ].map(([role, what]) => (
        <span key={role} className="flex items-center gap-2 rounded-full border border-glass/[0.08] bg-glass/[0.03] py-1 pr-3 pl-1">
          <span className="grid size-6 place-items-center rounded-full bg-beam/20 text-[10px] text-[#ffb27a]">{role[0]}</span>
          {role}
          <span className="font-normal text-night/50">· {what}</span>
        </span>
      ))}
    </div>
  ),
};

/** One feature as a card that links to its page. */
function FeatureCard({ feature, className, wide }: { feature: Feature; className?: string; wide?: boolean }) {
  const Icon = featureIcons[feature.slug];
  const picture = pictures[feature.slug];
  return (
    <Spotlight className={cn("rounded-[1.6rem] bg-gradient-to-b from-mist to-[#0a0c13] transition-[border-color] duration-300 hover:border-glass/15", className)}>
      <Link
        href={`/features/${feature.slug}`}
        className={cn("group flex h-full flex-col gap-6 p-6 sm:p-7", wide && "md:grid md:grid-cols-2 md:items-center md:gap-10")}
      >
        <div>
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl border border-glass/10 bg-glass/[0.04] text-[#ff9a5c]">
              <Icon aria-hidden className="size-5" />
            </span>
            {feature.soon && <SoonTag />}
          </div>
          <h3 className="mt-5 text-xl font-semibold">{feature.label}</h3>
          <p className="mt-2 text-[15px] leading-relaxed text-night/65">{feature.summary}</p>
          <span className="mt-5 inline-flex items-center gap-1.5 text-[15px] font-semibold">
            {feature.soon ? "See what is coming" : `More about ${feature.label.toLowerCase()}`}
            <span aria-hidden className="text-beam transition-transform duration-300 group-hover:translate-x-1">
              →
            </span>
          </span>
        </div>
        {picture && (
          <div aria-hidden className="mt-auto">
            {picture}
          </div>
        )}
      </Link>
    </Spotlight>
  );
}

/** What works today, as a grid of cards of two sizes, with the stores Stoklix reads from in the last one. */
export function FeatureBento() {
  const live = features.filter((f) => !f.soon);
  const by = (slug: string) => live.find((f) => f.slug === slug)!;
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-5">
      <FeatureCard feature={by("orders")} wide className="md:col-span-2" />
      <FeatureCard feature={by("inventory")} />
      <FeatureCard feature={by("sales")} />
      <FeatureCard feature={by("advertising")} />
      <FeatureCard feature={by("reports")} />
      <FeatureCard feature={by("team")} className="md:col-span-2 lg:col-span-1" />
      <Spotlight className="rounded-[1.6rem] bg-gradient-to-b from-mist to-[#0a0c13] p-6 sm:p-7 md:col-span-2 lg:col-span-2">
        <h3 className="text-xl font-semibold">Where it reads from</h3>
        <p className="mt-2 text-[15px] text-night/65">
          Stoklix only reads your stores. Your listings, prices and stock there stay as they are.
        </p>
        <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
          {stores.map(({ channel, name, what }) => (
            <li key={name} className="flex items-center gap-3 rounded-xl border border-glass/[0.06] bg-glass/[0.03] px-3 py-2.5">
              <ChannelLogo channel={channel} className="size-7" />
              <span className="min-w-0">
                <span className="block text-[14px] font-semibold">{name}</span>
                <span className="block text-[13px] text-night/55">{what}</span>
              </span>
            </li>
          ))}
        </ul>
      </Spotlight>
    </div>
  );
}

/** Features as cards without pictures, for lists such as the coming ones or the rest on a feature's page. */
export function FeatureGrid({ list }: { list: Feature[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
      {list.map((f) => (
        <FeatureCard key={f.slug} feature={f} className={cn(f.soon && "border-dashed")} />
      ))}
    </div>
  );
}
