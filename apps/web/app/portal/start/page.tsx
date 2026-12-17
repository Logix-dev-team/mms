import type { Metadata } from "next";
import Link from "next/link";
import { FrontPage } from "@/components/front-page";
import { NewWorkspaceForm, SignOutButton } from "@/components/workspace-forms";
import { get } from "@/lib/server-api";
import type { Me } from "@/lib/types";

export const metadata: Metadata = { title: "New workspace" };

/** Opens another workspace, or a first one for someone who was taken out of theirs. */
export default async function StartPage() {
  const { user, workspace, canAddWorkspace } = await get<Me>("/me");
  const back = workspace && (
    <Link href="/portal" className="font-medium text-link hover:underline">
      Back to {workspace.name}
    </Link>
  );
  return canAddWorkspace ? (
    <FrontPage
      title="New workspace"
      description="For another business. It has its own data, logo, members and roles."
      footer={back || <SignOutButton email={user.email} />}
    >
      <NewWorkspaceForm />
    </FrontPage>
  ) : (
    <FrontPage
      title="No workspace"
      description="You aren't a member of a workspace. Ask someone in your team to invite you."
      footer={back}
    >
      <SignOutButton email={user.email} />
    </FrontPage>
  );
}
