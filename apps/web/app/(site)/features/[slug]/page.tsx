import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { AdsCloseUp, MonthsCloseUp, ProfitCloseUp, ProgressCloseUp } from "@/components/site/close-ups";
import { FeatureDetail } from "@/components/site/feature-detail";
import { AiChat, DispatchFlow, PhoneChat, SoonTag } from "@/components/site/new-features";
import { CallToAction, FeatureLinks, Heading, MainButton, PageTop, Stage, wide } from "@/components/site/parts";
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
  return (
    <main>
      <PageTop title={title} text={intro}>
        {soon && (
          <p className="mt-6 flex flex-wrap items-center gap-3 text-night/60">
            <SoonTag /> Not in the portal yet. This page shows what is coming.
          </p>
        )}
        <div className="mt-8">
          <MainButton />
        </div>
      </PageTop>
      {shot && (
        <div className={wide}>
          <Stage shot={shot} label={label} priority />
        </div>
      )}
      <section className={cn(wide, "py-16 sm:py-24", closeUp && "grid items-center gap-x-20 gap-y-12 grid-cols-1 lg:grid-cols-2")}>
        <dl className={cn("grid gap-x-16 gap-y-10", !closeUp && "sm:grid-cols-2", !closeUp && points.length === 3 && "lg:grid-cols-3")}>
          {points.map((p) => (
            <div key={p.title} className="max-w-md">
              <dt className="text-xl font-semibold">{p.title}</dt>
              <dd className="mt-2 text-night/75">{p.text}</dd>
            </div>
          ))}
        </dl>
        {closeUp && <div className="rounded-3xl bg-mist p-5 sm:p-8">{closeUp}</div>}
      </section>
      <FeatureDetail slug={slug} />
      <section className={cn(wide, "pt-20 pb-12 sm:pt-28")}>
        <Heading className="mb-8">It works with the rest</Heading>
        <FeatureLinks features={features.filter((f) => f.slug !== slug)} />
      </section>
      <CallToAction />
    </main>
  );
}
