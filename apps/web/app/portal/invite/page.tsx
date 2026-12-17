import type { Metadata } from "next";
import { InviteForm } from "@/components/invite-form";

// The address holds the invite, so it isn't passed on to other sites.
export const metadata: Metadata = { title: "Join a workspace", referrer: "no-referrer" };

export default function InvitePage() {
  return <InviteForm />;
}
