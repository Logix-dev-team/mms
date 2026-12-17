import { LockKeyhole } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { getMe } from "@/lib/me";

export const metadata: Metadata = { title: "No access" };

export default async function NoAccessPage() {
  const { role, workspace } = await getMe();
  return (
    <Empty className="min-h-[60svh]">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <LockKeyhole />
        </EmptyMedia>
        <EmptyTitle>Your role can&apos;t open this page</EmptyTitle>
        <EmptyDescription>
          You are {role.name} in {workspace.name}. Ask someone who manages its members if you need access.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild>
          <Link href="/portal">Back to the start</Link>
        </Button>
      </EmptyContent>
    </Empty>
  );
}
