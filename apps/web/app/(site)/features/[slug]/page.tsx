import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { AdsCloseUp, MonthsCloseUp, ProfitCloseUp, ProgressCloseUp } from "@/components/site/close-ups";
import { FeatureGrid, featureIcons } from "@/components/site/feature-cards";
import { FeatureDetail } from "@/components/site/feature-detail";
import { Reveal, ScrollIn, Spotlight } from "@/components/site/motion";
import { AiChat, DispatchFlow, PhoneChat, SoonTag } from "@/components/site/new-features";
import { CallToAction, Heading, PageTop, Stage, TopButtons, wide } from "@/components/site/parts";
import { features } from "@/lib/site";
import { cn } from "@/lib/utils";

const closeUps: Record<string, ReactNode> = {
  orders: <ProgressCloseUp />,
  sales: <ProfitCloseUp />,
  advertising: <AdsCloseUp />,
  reports: <MonthsCloseUp />,
  dispatch: <DispatchFlow />,
  whatsapp: <PhoneChat />,
  assistant: <AiChat />,
};

export const dynamicParams = false;
export const generateStaticParams = () => features.map(({ slug }) => ({ slug }));

const find = async (params: Promise<{ slug: string }>) => {
  const { slug } = await params;
  return features.find((f) => f.slug === slug) ?? notFound();
};

export async function generateMetadata({ params }: PageProps<"/features/[slug]">): Promise<Metadata> {
  const { label, summary } = await find(params);
  return { title: label, description: summary };
}

export default async function FeaturePage({ params }: PageProps<"/features/[slug]">) {
  const { slug, label, title, intro, shot, points, soon } = await find(params);
  const closeUp = closeUps[slug];
  const at = features.findIndex((f) => f.slug === slug);
  const before = features[(at - 1 + features.length) % features.length];
  const after = features[(at + 1) % features.length];
  // The three after the next one, which already has its own link above.
  const more = [2, 3, 4].map((n) => features[(at + n) % features.length]);

  return (
    <main>
      <PageTop center crumb={{ href: "/features", label: "All features" }} eyebrow={label} title={title} text={intro}>
        {soon && (
          <p className="mt-6 flex flex-wrap items-center justify-center gap-3 text-night/60">
            <SoonTag /> Not in the portal yet. This page shows what is coming.
          </p>
        )}
        <TopButtons second={{ href: "/pricing", label: "See pricing" }} />
      </PageTop>

      {shot && (
        <div className={cn(wide, "pb-4")}>
          <ScrollIn>
            <Stage shot={shot} label={label} priority />
          </ScrollIn>
        </div>
      )}

      <section className={cn(wide, "py-20 sm:py-28", closeUp && "grid items-center gap-x-16 gap-y-12 lg:grid-cols-2")}>
        <div>
          <Heading className={cn(!closeUp && "mb-10")}>What it does for you</Heading>
          <ol className={cn("grid gap-4", closeUp ? "mt-10" : "sm:grid-cols-2", !closeUp && points.length === 3 && "lg:grid-cols-3")}>
            {points.map((p, i) => (
              <li key={p.title}>
                <Reveal delay={i * 0.06}>
                  <div className="flex h-full gap-4 rounded-2xl border border-glass/[0.07] bg-gradient-to-b from-mist to-[#0a0c13] p-5 sm:p-6">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-beam/15 font-display text-[15px] text-[#ff9a5c] tabular-nums">
                      {i + 1}
                    </span>
                    <div>
                      <h3 className="text-lg font-semibold">{p.title}</h3>
                      <p className="mt-1.5 text-night/65">{p.text}</p>
                    </div>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
        {closeUp && (
          <ScrollIn from="right">
            <Spotlight className="rounded-[2rem] bg-gradient-to-b from-mist to-[#0a0c13] p-5 sm:p-8">
              <div aria-hidden className="glow absolute inset-0 -z-10 opacity-40" />
              {closeUp}
            </Spotlight>
          </ScrollIn>
        )}
      </section>

      <FeatureDetail slug={slug} />

      {/* The features either side of this one. */}
      <nav aria-label="Other features" className={cn(wide, "grid gap-4 pt-20 sm:grid-cols-2 sm:pt-28")}>
        {[
          { f: before, next: false },
          { f: after, next: true },
        ].map(({ f, next }) => {
          const Icon = featureIcons[f.slug];
          return (
            <Link
              key={String(next)}
              href={`/features/${f.slug}`}
              className={cn(
                "group flex items-center gap-4 rounded-2xl border border-glass/[0.07] bg-glass/[0.02] p-5 transition-colors hover:border-glass/15 hover:bg-glass/[0.04]",
                next && "flex-row-reverse text-right",
              )}
            >
              <span aria-hidden className={cn("text-xl text-beam transition-transform duration-300", next ? "group-hover:translate-x-1" : "group-hover:-translate-x-1")}>
                {next ? "→" : "←"}
              </span>
              <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-glass/10 bg-glass/[0.04] text-[#ff9a5c]">
                <Icon aria-hidden className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] text-night/50">{next ? "Next" : "Previous"}</span>
                <span className="block truncate text-lg font-semibold">{f.label}</span>
              </span>
            </Link>
          );
        })}
      </nav>

      <section className={cn(wide, "pt-20 pb-24 sm:pt-28 sm:pb-32")}>
        <Heading className="mb-10">It works with the rest</Heading>
        <ScrollIn>
          <FeatureGrid list={more} />
        </ScrollIn>
      </section>
      <CallToAction />
    </main>
  );
}
