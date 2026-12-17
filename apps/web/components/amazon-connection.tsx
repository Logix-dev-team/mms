"use client";

import { Check, CircleAlert, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { amazonStores } from "@/lib/amazon-stores";
import { send, useSubmit } from "@/lib/client-api";
import { plural } from "@/lib/format";
import type { Connection, Marketplace } from "@/lib/types";
import { DeleteButton, Dropdown, ErrorNote, FormField, Modal, When } from "./shared";

/** Connects a store that has no marketplace here yet. */
export function ConnectAmazonButton({ first }: { first: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={first ? "default" : "outline"} onClick={() => setOpen(true)}>
        {first ? "Connect Amazon" : "Add another store"}
      </Button>
      {open && <ConnectDialog onClose={() => setOpen(false)} />}
    </>
  );
}

/** One Amazon marketplace: whether its orders come in by themselves, and what is in the way when some don't. */
export function AmazonRow({ marketplace, state }: { marketplace: Pick<Marketplace, "id" | "name">; state: Connection }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { busy, error, run } = useSubmit();
  const { connection, problems } = state;
  const path = `/marketplaces/${marketplace.id}/connection`;
  const store = amazonStores.find((s) => s.value === connection?.store);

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
                {store?.label}.{" "}
                {connection.checkedAt ? (
                  <>
                    Last checked <When iso={connection.checkedAt} />
                  </>
                ) : (
                  "The first check is about to start."
                )}
              </>
            )}
          </p>
        </div>
        <div className="flex gap-2">
          {connection && (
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
      {open && <ConnectDialog marketplace={marketplace} connection={connection} onClose={() => setOpen(false)} />}
    </li>
  );
}

function KeyFields({ store }: { store?: string }) {
  return (
    <>
      <FormField label="Amazon store">
        <Dropdown
          name="store"
          required
          placeholder="Choose a store"
          choices={amazonStores}
          defaultValue={store}
        />
      </FormField>
      <FormField label="Client ID">
        <Input name="clientId" autoComplete="off" spellCheck={false} required maxLength={400} />
      </FormField>
      <FormField label="Client secret">
        <Input name="clientSecret" type="password" autoComplete="new-password" required maxLength={400} />
      </FormField>
      <FormField label="Refresh token" hint="Choose Authorize app next to your app, and copy the token it gives you.">
        <Input name="refreshToken" type="password" autoComplete="new-password" required maxLength={4000} />
      </FormField>
    </>
  );
}

/** Without a marketplace, one is added for the store. */
function ConnectDialog({
  marketplace,
  connection,
  onClose,
}: {
  marketplace?: Pick<Marketplace, "id" | "name">;
  connection?: Connection["connection"];
  onClose: () => void;
}) {
  const router = useRouter();
  const { busy, error, run } = useSubmit();
  const path = marketplace && `/marketplaces/${marketplace.id}/connection`;
  return (
    <Modal title={marketplace ? `${connection ? "Edit" : "Connect"} ${marketplace.name}` : "Connect Amazon"} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const body = Object.fromEntries(new FormData(e.currentTarget));
          run(async () => {
            await (path ? send("PUT", path, body) : send("POST", "/integrations/amazon", body));
            router.refresh();
            onClose();
          });
        }}
      >
        <p className="text-sm text-muted-foreground">
          {connection
            ? "To change the store or a key, enter all three keys again. The saved ones are never shown."
            : "You find all three keys in Seller Central, under Apps and Services, then Develop Apps."}
        </p>
        <KeyFields store={connection?.store} />
        {!connection && (
          <p className="text-sm text-muted-foreground">
            Products in Stoklix need the same SKUs as on Amazon. Orders placed before you connect aren&apos;t added, so
            count your stock first. Nothing is changed on Amazon.
          </p>
        )}
        <ErrorNote>{error}</ErrorNote>
        <div className="flex gap-2 pt-1">
          <Button disabled={busy}>{busy ? "Checking with Amazon" : connection ? "Save" : "Connect"}</Button>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </div>
        {path && connection && (
          <div className="border-t pt-3">
            <DeleteButton
              label="Disconnect"
              confirm="New orders will stop coming in. The ones already here stay."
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

type Trial = { orders: { reference: string; status: string; units: number }[]; stock: [number, number, number, number]; missed: string };

/** For someone whose production app isn't approved yet. */
export function SandboxTestButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Test sandbox keys
      </Button>
      {open && <SandboxDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function SandboxDialog({ onClose }: { onClose: () => void }) {
  const { busy, error, run } = useSubmit();
  const [trial, setTrial] = useState<Trial>();
  if (trial) {
    const [before, after, during, back] = trial.stock;
    const results = [
      "Amazon accepted your sandbox keys.",
      `Stoklix read ${plural(trial.orders.length, "example order")} from Amazon's sandbox.`,
      `Adding ${trial.orders.length === 1 ? "it" : "them"} took test stock from ${before} units to ${after}.`,
      `One more order took it to ${during}, and cancelling that put it back to ${back}.`,
      "Everything was undone, so your own orders and stock haven't changed.",
    ];
    return (
      <Modal title="The sandbox test passed" onClose={onClose}>
        <ul className="space-y-2.5">
          {results.map((text) => (
            <li key={text} className="flex items-start gap-2.5">
              <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-ok" /> {text}
            </li>
          ))}
        </ul>
        {trial.missed && (
          <p className="text-sm text-muted-foreground">
            A second example couldn&apos;t be read by its number, which doesn&apos;t affect the results above. {trial.missed}
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          Your real orders need a production app. Once Amazon approves it, choose Connect and enter its keys.
        </p>
        <div>
          <Button onClick={onClose}>Done</Button>
        </div>
      </Modal>
    );
  }
  return (
    <Modal title="Test sandbox keys" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const body = Object.fromEntries(new FormData(e.currentTarget));
          run(async () => setTrial(await send<Trial>("POST", "/integrations/amazon/sandbox", body)));
        }}
      >
        <p className="text-sm text-muted-foreground">
          Reads Amazon&apos;s made-up orders and tries them out. Neither the keys nor the orders are kept.
        </p>
        <KeyFields />
        <ErrorNote>{error}</ErrorNote>
        <div className="flex gap-2 pt-1">
          <Button disabled={busy}>{busy ? "Testing" : "Run the test"}</Button>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}
