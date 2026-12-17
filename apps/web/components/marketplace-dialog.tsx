"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { send, useSubmit } from "@/lib/client-api";
import type { Marketplace } from "@/lib/types";
import { channelChoices, channelName } from "./channel";
import { currencyChoices } from "./price-input";
import { useCan, useSettings } from "./me-provider";
import { DeleteButton, Dropdown, Modal, ErrorNote, FormField } from "./shared";

/** Adds a marketplace, or edits the one it is given. */
export function MarketplaceButton({ marketplace }: { marketplace?: Marketplace }) {
  const can = useCan();
  const [open, setOpen] = useState(false);
  if (!can("marketplaces.manage")) return null;
  return (
    <>
      <Button variant={marketplace ? "outline" : "default"} onClick={() => setOpen(true)}>
        {marketplace ? "Edit marketplace" : "Add marketplace"}
      </Button>
      {open && <MarketplaceDialog marketplace={marketplace} onClose={() => setOpen(false)} />}
    </>
  );
}

function MarketplaceDialog({ marketplace, onClose }: { marketplace?: Marketplace; onClose: () => void }) {
  const router = useRouter();
  const settings = useSettings();
  const { busy, error, run } = useSubmit();
  const [channel, setChannel] = useState(marketplace?.channel ?? "");
  const [name, setName] = useState(marketplace?.name ?? "");

  function choose(next: string) {
    // Suggests the name, unless something else has been typed. "Other" and your own shops have no name to suggest.
    const suggested = (c: string) => (c === "other" || c === "website" || c === "wordpress" ? "" : channelName(c));
    if (!name.trim() || name === suggested(channel)) setName(suggested(next));
    setChannel(next);
  }

  function save(form: FormData) {
    const body = {
      name,
      channel,
      description: String(form.get("description")),
      currency: form.get("currency"),
    };
    return run(async () => {
      if (marketplace) {
        await send("PATCH", `/marketplaces/${marketplace.id}`, body);
        router.refresh();
        onClose();
      } else {
        const created = await send<Marketplace>("POST", "/marketplaces", body);
        router.push(`/portal/marketplaces/${created.id}`);
        router.refresh();
      }
    });
  }

  return (
    <Modal title={marketplace ? "Edit marketplace" : "Add marketplace"} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save(new FormData(e.currentTarget));
        }}
      >
        <FormField label="Marketplace">
          <Dropdown
            placeholder="Choose a marketplace"
            required
            choices={channelChoices}
            value={channel}
            onValueChange={choose}
          />
        </FormField>
        <FormField label="Name" hint="Make it specific if you sell there more than once, such as Amazon UAE.">
          <Input required maxLength={200} value={name} onChange={(e) => setName(e.target.value)} />
        </FormField>
        <FormField label="Description (optional)">
          <Textarea name="description" rows={2} defaultValue={marketplace?.description} />
        </FormField>
        <FormField label="Usual currency" hint="New prices start with this one. You can choose another for any price.">
          <Dropdown name="currency" choices={currencyChoices} defaultValue={marketplace?.currency ?? settings.currency} />
        </FormField>
        <ErrorNote>{error}</ErrorNote>
        <div className="flex gap-2 pt-1">
          <Button disabled={busy}>{marketplace ? "Save changes" : "Add marketplace"}</Button>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </div>
        {marketplace && (
          <div className="border-t pt-3">
            <DeleteButton
              label="Delete marketplace"
              confirm={`Delete ${marketplace.name}? This can't be undone.`}
              disabled={busy}
              onDelete={() =>
                run(async () => {
                  await send("DELETE", `/marketplaces/${marketplace.id}`);
                  router.push("/portal/marketplaces");
                  router.refresh();
                })
              }
            />
          </div>
        )}
      </form>
    </Modal>
  );
}
