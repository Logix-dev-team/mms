import type { Metadata } from "next";
import { AmazonRow, ConnectAmazonButton, SandboxTestButton } from "@/components/amazon-connection";
import { ChannelLogo } from "@/components/channel";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requirePermission } from "@/lib/me";
import { get } from "@/lib/server-api";
import type { Connection, Marketplace } from "@/lib/types";

export const metadata: Metadata = { title: "Integrations" };

const later = [
  { name: "Noon", logo: <ChannelLogo channel="noon" className="size-9" /> },
  { name: "Shopify", logo: <ChannelLogo channel="shopify" className="size-9" /> },
  {
    name: "WordPress",
    logo: (
      <span
        aria-hidden
        className="grid size-9 shrink-0 place-items-center rounded-[22%] bg-[#21759b] font-serif text-lg font-bold text-white"
      >
        W
      </span>
    ),
  },
  { name: "Your own website", logo: <ChannelLogo channel="website" className="size-9" /> },
];

export default async function IntegrationsPage() {
  await requirePermission("marketplaces.manage");
  const amazon = (await get<Marketplace[]>("/marketplaces")).filter((m) => m.channel === "amazon");
  const states = await Promise.all(amazon.map((m) => get<Connection>(`/marketplaces/${m.id}/connection`)));

  return (
    <div className="max-w-3xl space-y-6">
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <ChannelLogo channel="amazon" className="size-9" />
            <div>
              <CardTitle>Amazon</CardTitle>
              <CardDescription>Adds new orders every ten minutes and takes them out of stock.</CardDescription>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {states.every((s) => !s.connection) && <SandboxTestButton />}
            <ConnectAmazonButton first={amazon.length === 0} />
          </div>
        </CardHeader>
        {amazon.length > 0 && (
          <CardContent>
            <ul className="divide-y border-t">
              {amazon.map((m, i) => (
                <AmazonRow key={m.id} marketplace={m} state={states[i]!} />
              ))}
            </ul>
          </CardContent>
        )}
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Not available yet</CardTitle>
          <CardDescription>Until these can be connected, add their orders by hand.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-4 sm:grid-cols-2">
            {later.map(({ name, logo }) => (
              <li key={name} className="flex items-center gap-3 font-medium">
                {logo} {name}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
