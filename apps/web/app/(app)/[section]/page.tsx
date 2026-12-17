import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { sections } from "@/lib/sections";

type Props = PageProps<"/[section]">;

/** The menu section at this address, if it is still to be built. Built ones have a page of their own. */
async function find(params: Props["params"]) {
  const { section } = await params;
  const found = sections.find((s) => s.href === `/${section}`);
  if (!found?.comingSoon) notFound();
  return found;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await find(params)).label };
}

export default async function ComingSoonPage({ params }: Props) {
  const { label, icon: Icon, comingSoon } = await find(params);
  return (
    <>
      <PageHeader title={label} />
      <Empty className="border bg-card bg-linear-to-b from-accent to-card to-60% py-20">
        <EmptyHeader>
          <span aria-hidden className="mb-2 grid size-16 place-items-center rounded-2xl bg-primary/15 text-link">
            <Icon className="size-8" strokeWidth={1.75} />
          </span>
          <Badge className="bg-low-soft text-low-text">Coming soon</Badge>
          <EmptyTitle className="text-xl font-semibold">We’re working on this page</EmptyTitle>
          <EmptyDescription>{comingSoon}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild variant="outline">
            <Link href="/">Back to the dashboard</Link>
          </Button>
        </EmptyContent>
      </Empty>
    </>
  );
}
