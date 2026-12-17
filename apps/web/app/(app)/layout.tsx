import { cookies } from "next/headers";
import { Shell } from "@/components/shell";
import { get } from "@/lib/server-api";
import type { Marketplace, User } from "@/lib/types";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  // `get` sends anyone who isn't signed in to the login page.
  const [user, marketplaces, cookieStore] = await Promise.all([
    get<User>("/auth/me"),
    get<Marketplace[]>("/marketplaces"),
    cookies(),
  ]);
  return (
    <Shell user={user} marketplaces={marketplaces} menuOpen={cookieStore.get("sidebar_state")?.value !== "false"}>
      {children}
    </Shell>
  );
}
