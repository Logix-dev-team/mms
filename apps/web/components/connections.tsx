"use client";

import { CircleAlert, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { amazonStores } from "@/lib/amazon-stores";
import { send, useSubmit } from "@/lib/client-api";
import { plural } from "@/lib/format";
import type { Connection, Marketplace } from "@/lib/types";
import { AmazonFields, NoonFields, noonStores, ShopifyFields, WebsiteFields, WooFields } from "./connection-fields";
import { ImportProductsButton } from "./import-products";
import { DeleteButton, ErrorNote, Modal, When } from "./shared";
import { WebsiteGuide } from "./website-guide";

function ShopifySteps() {
  const strong = "font-medium text-foreground";
  return (
    <>
      <p>Shopify gives keys to an app of your own, which takes a few minutes to make. Use the account that owns the store.</p>
      <ol className="mt-2 list-decimal space-y-1.5 pl-5 marker:text-muted-foreground">
        <li>
          Open the{" "}
          <a
            href="https://dev.shopify.com/dashboard/"
            target="_blank"
            rel="noreferrer"
            className="font-medium text-foreground underline underline-offset-2"
          >
            Dev Dashboard
          </a>
          , choose <b className={strong}>Create app</b> and start from the Dev Dashboard.
        </li>
        <li>
          Under <b className={strong}>Versions</b>, set these scopes, then release:{" "}
          <code className="text-foreground select-all">
            read_orders,
            <wbr />
            read_products,
            <wbr />
            read_inventory
          </code>
        </li>
        <li>
          Under <b className={strong}>Settings</b>, <b className={strong}>Access requests</b>, ask for protected customer
          data, with name, address and phone.
        </li>
        <li>
          Choose <b className={strong}>Install app</b> and pick your store.
        </li>
        <li>
          Copy the client ID and secret from <b className={strong}>Settings</b>.
        </li>
      </ol>
    </>
  );
}

function NoonSteps() {
  const strong = "font-medium text-foreground";
  return (
    <>
      <p>Noon gives a key file to a service account. Use the one of your own Noon account.</p>
      <ol className="mt-2 list-decimal space-y-1.5 pl-5 marker:text-muted-foreground">
        <li>
          Open{" "}
          <a
            href="https://access.noon.partners/en/"
            target="_blank"
            rel="noreferrer"
            className="font-medium text-foreground underline underline-offset-2"
          >
            Noon&apos;s Access page
          </a>{" "}
          and go to <b className={strong}>API Users</b>.
        </li>
        <li>
          Choose <b className={strong}>Add Service Account</b>, with a role that can see your products and offers. Noon
          allows one account, so if you have one already, add a key to it.
        </li>
        <li>
          Choose <b className={strong}>Add</b>. The key file downloads once, so keep it safe.
        </li>
      </ol>
    </>
  );
}

/** What differs between the kinds of store that can be connected. */
const kinds = {
  amazon: {
    name: "Amazon",
    hasProducts: false,
    hasOrders: true,
    Fields: AmazonFields,
    where: "You find all three keys in Seller Central, under Apps and Services, then Develop Apps.",
    again: "To change the store or a key, enter all three keys again. The saved ones are never shown.",
    storeLabel: (store: string) => amazonStores.find((s) => s.value === store)?.label ?? store,
  },
  wordpress: {
    name: "WordPress",
    /** Whether its products can be brought in, and whether its orders come in by themselves. */
    hasProducts: true,
    hasOrders: true,
    Fields: WooFields,
    where:
      "In WordPress, go to WooCommerce, Settings, Advanced, REST API and choose Add key. Pick an administrator as the user, and Read as the permission.",
    again: "To change the address or a key, enter both keys again. The saved ones are never shown.",
    storeLabel: (store: string) => store.replace("https://", ""),
  },
  shopify: {
    name: "Shopify",
    hasProducts: true,
    hasOrders: true,
    Fields: ShopifyFields,
    where: <ShopifySteps />,
    again: "To change the address or a key, enter the client ID and secret again. The saved ones are never shown.",
    storeLabel: (store: string) => store,
  },
  noon: {
    name: "Noon",
    hasProducts: true,
    hasOrders: false,
    Fields: NoonFields,
    where: <NoonSteps />,
    again: "To change the store or the key, choose a key file again. The saved one is never shown.",
    storeLabel: (store: string) => noonStores.find((s) => s.value === store)?.label ?? store,
  },
  website: {
    name: "your website",
    hasProducts: true,
    hasOrders: true,
    Fields: WebsiteFields,
    where: <WebsiteGuide />,
    again: "To change the address or the key, enter the key again. The saved one is never shown.",
    storeLabel: (store: string) => URL.parse(store)?.host ?? store,
  },
};
export type Kind = keyof typeof kinds;

/** Connects a store that has no marketplace here yet. */
export function ConnectButton({ kind, first }: { kind: Kind; first: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={first ? "default" : "outline"} onClick={() => setOpen(true)}>
        {first ? `Connect ${kinds[kind].name}` : "Add another store"}
      </Button>
      {open && <ConnectDialog kind={kind} onClose={() => setOpen(false)} />}
    </>
  );
}

/** One marketplace: whether its orders come in by themselves, and what is in the way when some don't. */
export function ConnectionRow({
  kind,
  marketplace,
  state,
  mayImport,
  mayUpdate,
}: {
  kind: Kind;
  marketplace: Pick<Marketplace, "id" | "name">;
  state: Connection;
  /** Whether the user may add products, and change the stock of those already here. */
  mayImport: boolean;
  mayUpdate: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { busy, error, run } = useSubmit();
  const { connection, problems } = state;
  const { hasProducts, hasOrders } = kinds[kind];
  const path = `/marketplaces/${marketplace.id}/connection`;

  return (
    <li className="py-4 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <Link href={`/portal/marketplaces/${marketplace.id}`} className="font-semibold hover:underline">
            {marketplace.name}
          </Link>
          <p className="mt-0.5 text-muted-foreground">
            {!connection ? (
              "Not connected"
            ) : (
              <>
                {kinds[kind].storeLabel(connection.store)}.{" "}
                {connection.checkedAt ? (
                  <>
                    {hasOrders ? "Last checked" : "Last import"} <When iso={connection.checkedAt} />
                  </>
                ) : hasOrders ? (
                  "The first check is about to start."
                ) : (
                  "Nothing imported yet."
                )}
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {connection && hasProducts && mayImport && (
            <ImportProductsButton marketplace={marketplace} mayUpdate={mayUpdate} bySku={kind === "noon"} />
          )}
          {connection && hasOrders && (
            <Button
              variant="outline"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await send("POST", `${path}/sync`);
                  router.refresh();
                })
              }
            >
              <RefreshCw aria-hidden className={busy ? "animate-spin motion-reduce:animate-none" : undefined} />
              {busy ? "Checking" : "Check now"}
            </Button>
          )}
          <Button
            variant={connection ? "outline" : "default"}
            aria-label={`${connection ? "Edit" : "Connect"} ${marketplace.name}`}
            onClick={() => setOpen(true)}
          >
            {connection ? "Edit" : "Connect"}
          </Button>
        </div>
      </div>

      {(connection?.error || error) && (
        <p role="alert" className="mt-4 flex items-start gap-2 rounded-lg bg-out-soft px-3.5 py-3 text-destructive">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" /> {error || connection?.error}
        </p>
      )}
      {problems.length > 0 && (
        <details className="mt-4 rounded-lg bg-low-soft px-3.5 py-3" open={problems.length <= 5}>
          <summary className="cursor-pointer font-medium text-low-text">
            {problems.length === 50 ? "50 or more orders" : plural(problems.length, "order")} couldn&apos;t be added yet
          </summary>
          <ul className="mt-2 space-y-1.5">
            {problems.map((p) => (
              <li key={p.reference}>
                <span className="font-medium tabular-nums">{p.reference}</span>: {p.message}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-muted-foreground">Each is tried again at every check, so fixing the cause is enough.</p>
        </details>
      )}
      {open && <ConnectDialog kind={kind} marketplace={marketplace} connection={connection} onClose={() => setOpen(false)} />}
    </li>
  );
}

/** Without a marketplace, one is added for the store. */
function ConnectDialog({
  kind,
  marketplace,
  connection,
  onClose,
}: {
  kind: Kind;
  marketplace?: Pick<Marketplace, "id" | "name">;
  connection?: Connection["connection"];
  onClose: () => void;
}) {
  const router = useRouter();
  const { busy, error, run } = useSubmit();
  const { name, Fields, where, again, hasProducts, hasOrders } = kinds[kind];
  const path = marketplace && `/marketplaces/${marketplace.id}/connection`;
  return (
    <Modal title={marketplace ? `${connection ? "Edit" : "Connect"} ${marketplace.name}` : `Connect ${name}`} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const body = { channel: kind, ...Object.fromEntries(new FormData(e.currentTarget)) };
          run(async () => {
            await (path ? send("PUT", path, body) : send("POST", "/integrations", body));
            router.refresh();
            onClose();
          });
        }}
      >
        <div className="text-sm text-muted-foreground">{connection ? again : where}</div>
        <Fields store={connection?.store} />
        {!connection && (
          <p className="text-sm text-muted-foreground">
            {!hasOrders
              ? "Once connected, you can bring in names, prices and stock by SKU. Orders are still added by hand."
              : hasProducts
              ? "Once connected, you can bring in your products with their stock. Orders placed before that aren't added."
              : `Products in Stoklix need the same SKUs as on ${name}. Orders placed before you connect aren't added, so count your stock first.`}{" "}
            Nothing is changed on {name}.
          </p>
        )}
        <ErrorNote>{error}</ErrorNote>
        <div className="flex gap-2 pt-1">
          <Button disabled={busy}>{busy ? `Checking with ${name}` : connection ? "Save" : "Connect"}</Button>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </div>
        {path && connection && (
          <div className="border-t pt-3">
            <DeleteButton
              label="Disconnect"
              confirm={hasOrders ? "New orders will stop coming in. The ones already here stay." : "Your products and their stock stay here."}
              disabled={busy}
              onDelete={() =>
                run(async () => {
                  await send("DELETE", path);
                  router.refresh();
                  onClose();
                })
              }
            />
          </div>
        )}
      </form>
    </Modal>
  );
}

