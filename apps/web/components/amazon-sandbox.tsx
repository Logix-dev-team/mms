"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { send, useSubmit } from "@/lib/client-api";
import { plural } from "@/lib/format";
import { AmazonFields } from "./connection-fields";
import { ErrorNote, Modal } from "./shared";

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
        <AmazonFields />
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
