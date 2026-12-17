import type { Metadata } from "next";
import { cookies } from "next/headers";
import { MeProvider } from "@/components/me-provider";
import { Shell } from "@/components/shell";
import { getMe } from "@/lib/me";
import { get } from "@/lib/server-api";
import type { Marketplace } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { workspace } = await getMe();
  return { title: { absolute: workspace.name, template: `%s · ${workspace.name}` } };
}

export default async function AppLayout({ children }: LayoutProps<"/portal">) {
  // Sends anyone who isn't signed in to the login page.
  const me = await getMe();
  const [marketplaces, cookieStore] = await Promise.all([get<Marketplace[]>("/marketplaces"), cookies()]);
  return (
    // Starts over when the workspace changes, so that nothing typed in one is left in the other.
    <MeProvider key={me.workspace.id} me={me}>
      <Shell marketplaces={marketplaces} menuOpen={cookieStore.get("sidebar_state")?.value !== "false"}>
        {children}
      </Shell>
    </MeProvider>
  );
}
