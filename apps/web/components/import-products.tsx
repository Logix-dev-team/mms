"use client";

import { Check, CircleAlert, Download } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { send, useSubmit } from "@/lib/client-api";
import { plural } from "@/lib/format";
import type { ImportedPage, Marketplace } from "@/lib/types";
import { ErrorNote, FormField, Modal } from "./shared";

type Props = { marketplace: Pick<Marketplace, "id" | "name">; mayUpdate: boolean; /** For a store that can't list its products, so that someone has to say which. */ bySku: boolean };

/** One per line, as copied from a sheet, or with commas in between. */
const skusIn = (text: string) => [...new Set(text.split(/[\n\r\t,;]+/).map((s) => s.trim()).filter(Boolean))];

/** Brings a connected shop's products in. */
export function ImportProductsButton(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Download aria-hidden /> Import products
      </Button>
      {open && <ImportDialog {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

function ImportDialog({ marketplace, mayUpdate, bySku, onClose }: Props & { onClose: () => void }) {
  const router = useRouter();
  const { busy, error, run } = useSubmit();
  const [update, setUpdate] = useState(false);
  const [text, setText] = useState("");
  const skus = skusIn(text);
  const [result, setResult] = useState<ImportedPage>();
  const stopped = useRef(false);
  const path = `/marketplaces/${marketplace.id}/connection`;

  const start = () =>
    run(async () => {
      stopped.current = false;
      setResult(undefined);
      let sum: ImportedPage = { added: 0, updated: 0, kept: 0, uncounted: [], skipped: [], read: 0 };
      try {
        do {
          const found: ImportedPage = await send("POST", `${path}/products`, { after: sum.next, update, ...(bySku && { skus }) });
          sum = {
            ...found,
            added: sum.added + found.added,
            updated: sum.updated + found.updated,
            kept: sum.kept + found.kept,
            uncounted: [...sum.uncounted, ...found.uncounted],
            skipped: [...sum.skipped, ...found.skipped],
            read: sum.read + found.read,
          };
          setResult(sum);
        } while (sum.next && !stopped.current);
        // Orders that were waiting for products can come in now. If that fails, the next check does it.
        if (!bySku && !stopped.current) await send("POST", `${path}/sync`).catch(() => undefined);
      } finally {
        router.refresh();
      }
    });
  const close = () => {
    stopped.current = true;
    onClose();
  };

  if (busy) {
    const done = result?.read ?? 0;
    return (
      <Modal title={`Importing from ${marketplace.name}`} onClose={close}>
        <p role="status" className="tabular-nums">
          {!result
            ? (bySku ? "Looking up the SKUs." : "Reading the shop's products.")
            : !result.next && !bySku
              ? "Checking for orders that were waiting for products."
              : result.total
                ? `${done} of ${plural(result.total, "product")} read.`
                : `${plural(done, "product")} read.`}
        </p>
        <div aria-hidden className="h-2 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${result?.total ? (done / result.total) * 100 : 5}%` }}
          />
        </div>
        <p className="text-sm text-muted-foreground">
          Keep this open until it is done. If you stop, what came in so far stays.
        </p>
        <div>
          <Button variant="outline" onClick={close}>
            Stop
          </Button>
        </div>
      </Modal>
    );
  }

  if (result && !error) return <Result result={result} bySku={bySku} onClose={close} />;

  return (
    <Modal title={`Import products from ${marketplace.name}`} onClose={close}>
      <p className="text-sm text-muted-foreground">
        {bySku
          ? "Noon doesn't give out a list of your products, so enter the SKUs you use there. Each is added with its name, brand, price and stock. Nothing is changed on Noon."
          : "Adds the shop's products with their variations, prices, stock and pictures. They are matched by SKU, so nothing is added twice. Nothing is changed in the shop."}
      </p>
      {bySku && (
        <FormField label="SKUs to add" hint="One per line. You can paste a column from a spreadsheet.">
          <Textarea
            className="max-h-52 min-h-28"
            autoComplete="off"
            spellCheck={false}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </FormField>
      )}
      {mayUpdate && (
        <label className="flex items-start gap-3">
          <Checkbox className="mt-0.5" checked={update} onCheckedChange={(on) => setUpdate(on === true)} />
          <span>
            <span className="font-medium">Also update products already here</span>
            <span className="block text-sm text-muted-foreground">
              Their price and stock in Stoklix are replaced by {bySku ? "Noon's" : "the shop's"}.
            </span>
          </span>
        </label>
      )}
      <ErrorNote>{error}</ErrorNote>
      {error && result && result.added + result.updated > 0 && (
        <p className="text-sm text-muted-foreground">
          {plural(result.added + result.updated, "SKU")} came in before that. Import again to add the rest.
        </p>
      )}
      <div className="flex gap-2 pt-1">
        <Button onClick={start} disabled={bySku && !skus.length && !update}>{error ? "Try again" : "Import products"}</Button>
        <Button variant="outline" onClick={close}>
          Cancel
        </Button>
      </div>
    </Modal>
  );
}

function Result({ result, bySku, onClose }: { result: ImportedPage; bySku: boolean; onClose: () => void }) {
  const { added, updated, kept, uncounted, skipped } = result;
  const lines = [
    added > 0 && `${plural(added, "SKU")} added.`,
    updated > 0 && `${plural(updated, "SKU")} updated to ${bySku ? "Noon's" : "the shop's"} price and stock.`,
    kept > 0 && `${plural(kept, "SKU")} already here and left as ${kept === 1 ? "it was" : "they were"}.`,
  ].filter((l) => l !== false);
  return (
    <Modal title={lines.length ? "Products imported" : "No products were imported"} onClose={onClose}>
      {lines.length > 0 ? (
        <ul className="space-y-2">
          {lines.map((text) => (
            <li key={text} className="flex items-start gap-2.5">
              <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-ok" /> {text}
            </li>
          ))}
        </ul>
      ) : (
        !skipped.length && <p>{bySku ? "There are no SKUs here to update yet." : "The shop has no products yet."}</p>
      )}
      {uncounted.length > 0 && (
        <Details title={`${plural(uncounted.length, "SKU")} without a stock count`}>
          <p>
            {bySku
              ? "The offer is switched off on Noon and shows no stock, so it starts at 0 here. If you do have some, enter it in Stoklix."
              : `The shop doesn't count ${uncounted.length === 1 ? "its" : "their"} stock, so it starts at 0. Orders for ${uncounted.length === 1 ? "it" : "them"} can't come in until you enter the stock in Stoklix.`}
          </p>
          <p className="mt-2 break-words">{uncounted.join(", ")}</p>
        </Details>
      )}
      {skipped.length > 0 && (
        <Details title={`${plural(new Set(skipped.map((s) => s.name)).size, "product")} not ${bySku ? "found or added" : "fully imported"}`}>
          <ul className="space-y-1.5">
            {skipped.map((s, i) => (
              <li key={i}>
                <span className="font-medium">{s.name}</span>: {s.message}
              </li>
            ))}
          </ul>
        </Details>
      )}
      <div>
        <Button onClick={onClose}>Done</Button>
      </div>
    </Modal>
  );
}

function Details({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="rounded-lg bg-low-soft px-3.5 py-3" open>
      <summary className="cursor-pointer font-medium text-low-text">
        <CircleAlert aria-hidden className="mr-1.5 inline size-4 align-[-3px]" />
        {title}
      </summary>
      <div className="mt-2 max-h-52 overflow-y-auto">{children}</div>
    </details>
  );
}
