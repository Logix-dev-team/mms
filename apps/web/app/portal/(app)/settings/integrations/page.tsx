import type { Metadata } from "next";
import { SandboxTestButton } from "@/components/amazon-sandbox";
import { ChannelLogo } from "@/components/channel";
import { ConnectButton, ConnectionRow, type Kind } from "@/components/connections";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { can, requirePermission } from "@/lib/me";
import { get } from "@/lib/server-api";
import type { Connection, Marketplace } from "@/lib/types";

export const metadata: Metadata = { title: "Integrations" };

const ready: { kind: Kind; name: string }[] = [
  { kind: "amazon", name: "Amazon" },
  { kind: "wordpress", name: "WordPress with WooCommerce" },
  { kind: "shopify", name: "Shopify" },
  { kind: "noon", name: "Noon" },
  { kind: "website", name: "Your own website" },
];

export default async function IntegrationsPage() {
  await requirePermission("marketplaces.manage");
  const [mayImport, mayUpdate] = await Promise.all([can("products.manage"), can("stock.manage")]);
  const marketplaces = (await get<Marketplace[]>("/marketplaces")).filter((m) => ready.some((r) => r.kind === m.channel));
  const rows = await Promise.all(
    marketplaces.map(async (m) => ({ marketplace: m, state: await get<Connection>(`/marketplaces/${m.id}/connection`) })),
  );

  return (
    <div className="max-w-3xl space-y-6">
      {ready.map(({ kind, name }) => {
        const own = rows.filter((r) => r.marketplace.channel === kind);
        return (
          <Card key={kind}>
            <CardHeader className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <ChannelLogo channel={kind} className="size-9" />
                <div>
                  <CardTitle>{name}</CardTitle>
                  <CardDescription>
                    {kind === "noon"
                      ? "Brings in prices and stock when you ask for them."
                      : "Adds new orders every ten minutes and takes them out of stock."}
                  </CardDescription>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {kind === "amazon" && own.every((r) => !r.state.connection) && <SandboxTestButton />}
                <ConnectButton kind={kind} first={own.length === 0} />
              </div>
            </CardHeader>
            {own.length > 0 && (
              <CardContent>
                <ul className="divide-y border-t">
                  {own.map(({ marketplace, state }) => (
                    <ConnectionRow
                      key={marketplace.id}
                      kind={kind}
                      marketplace={marketplace}
                      state={state}
                      mayImport={mayImport}
                      mayUpdate={mayUpdate}
                    />
                  ))}
                </ul>
              </CardContent>
            )}
          </Card>
        );
      })}
    </div>
  );
}
