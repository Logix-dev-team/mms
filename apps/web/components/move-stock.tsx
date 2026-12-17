"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { send, useSubmit } from "@/lib/client-api";
import { number, parseQuantity, plural } from "@/lib/format";
import type { Transfer } from "@/lib/types";
import { Can } from "./me-provider";
import { Day, Dropdown, ErrorNote, FormField, Modal } from "./shared";

/** Sends units of one SKU to another place. `options` is every place that has it. */
export function MoveStockDialog({
  sku,
  options,
  onClose,
}: {
  sku: string;
  options: { id: string; name: string; stock: number }[];
  onClose: () => void;
}) {
  const router = useRouter();
  const { busy, error, run } = useSubmit();
  // Most likely from wherever has the most.
  const [fromId, setFromId] = useState(options.toSorted((a, b) => b.stock - a.stock)[0].id);
  const [toId, setToId] = useState("");
  const [quantityText, setQuantityText] = useState("");
  const from = options.find((o) => o.id === fromId)!;
  const targets = options.filter((o) => o.id !== fromId);
  const to = targets.length === 1 ? targets[0] : targets.find((o) => o.id === toId);

  if (options.length < 2) {
    return (
      <Modal title={`Move stock: ${sku}`} onClose={onClose}>
        <p>
          This SKU is only in {from.name}. To move some of it elsewhere, first add a product with the same SKU to the
          marketplace or warehouse it should go to.
        </p>
      </Modal>
    );
  }

  const choice = (o: (typeof options)[number]) => ({ value: o.id, label: `${o.name} (${number(o.stock)} in stock)` });
  return (
    <Modal title={`Move stock: ${sku}`} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            if (!to) throw new Error("Choose where it goes.");
            const quantity = parseQuantity(quantityText);
            if (!quantity) throw new Error("Enter how many to move, as a whole number.");
            await send("POST", "/transfers", { fromVariantId: fromId, toVariantId: to.id, quantity });
            router.refresh();
            toast.success(`${plural(quantity, "unit")} of ${sku} on the way to ${to.name}`);
            onClose();
          });
        }}
      >
        <FormField label="From">
          <Dropdown choices={options.map(choice)} value={fromId} onValueChange={setFromId} />
        </FormField>
        <FormField label="To">
          <Dropdown
            // Remounts so that a place that is now "From" doesn't stay chosen.
            key={fromId}
            placeholder="Choose a place"
            choices={targets.map(choice)}
            value={to?.id}
            onValueChange={setToId}
          />
        </FormField>
        <FormField
          label="Units"
          hint={`They leave ${from.name} now and count as in transit until you mark them as received.`}
        >
          <Input
            required
            inputMode="numeric"
            value={quantityText}
            onChange={(e) => setQuantityText(e.target.value)}
            className="tabular-nums"
          />
        </FormField>
        <ErrorNote>{error}</ErrorNote>
        <div className="flex gap-2 pt-1">
          <Button disabled={busy}>Move stock</Button>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** One transfer on the way, to be marked as received or called off. */
export function TransferRow({ transfer }: { transfer: Transfer }) {
  const router = useRouter();
  const { busy, error, run } = useSubmit();
  const { id, sku, quantity, fromName, toName, createdAt } = transfer;
  const finish = (status: "received" | "cancelled") =>
    run(async () => {
      await send("POST", `/transfers/${id}/status`, { status });
      router.refresh();
      toast.success(
        status === "received" ? `${toName} received ${plural(quantity, "unit")}` : `${sku} is back in ${fromName}`,
      );
    });
  return (
    <li className="space-y-2 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium">
            {number(quantity)} × {sku}
          </p>
          <p className="text-[13px] text-muted-foreground">
            {fromName} <ArrowRight aria-label="to" className="inline size-3.5" /> {toName}, sent <Day iso={createdAt} />
          </p>
        </div>
        <Can do="stock.manage">
          <div className="flex gap-1">
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => finish("cancelled")}>
              Put back
            </Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => finish("received")}>
              Received
            </Button>
          </div>
        </Can>
      </div>
      <ErrorNote>{error}</ErrorNote>
    </li>
  );
}
