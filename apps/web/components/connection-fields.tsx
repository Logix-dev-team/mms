"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { amazonStores } from "@/lib/amazon-stores";
import { Dropdown, FormField } from "./shared";

/** The store and keys Amazon needs. */
export function AmazonFields({ store }: { store?: string }) {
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

/** The address and key a website of one's own needs. */
export function WebsiteFields({ store }: { store?: string }) {
  return (
    <>
      <FormField label="Address for Stoklix">
        <Input
          name="store"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          required
          maxLength={500}
          placeholder="https://myshop.com/api/stoklix"
          defaultValue={store}
        />
      </FormField>
      <FormField label="Key" hint="At least 20 characters.">
        <Input name="key" type="password" autoComplete="new-password" required minLength={20} maxLength={200} />
      </FormField>
    </>
  );
}

/** The store and key file Noon needs. The file is read here and sent along as text. */
export function NoonFields({ store }: { store?: string }) {
  const [text, setText] = useState("");
  return (
    <>
      <FormField label="Noon store">
        <Dropdown name="store" required placeholder="Choose a store" choices={noonStores} defaultValue={store} />
      </FormField>
      <FormField label="Key file" hint="The .json file Noon downloaded.">
        <Input
          type="file"
          accept=".json,application/json"
          className="file:mr-2.5"
          required
          onChange={async (e) => setText((await e.target.files?.[0]?.slice(0, 20_000).text()) ?? "")}
        />
      </FormField>
      <input type="hidden" name="keyFile" value={text} />
    </>
  );
}

/** Noon's stores, by its own code for each. */
export const noonStores = [
  { value: "ae", label: "Noon UAE" },
  { value: "sa", label: "Noon Saudi Arabia" },
  { value: "eg", label: "Noon Egypt" },
];

/** The address and keys a Shopify store needs. */
export function ShopifyFields({ store }: { store?: string }) {
  return (
    <>
      <FormField label="Store address" hint="Shopify shows it under Settings, Domains.">
        <Input
          name="store"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          required
          maxLength={500}
          placeholder="mystore.myshopify.com"
          defaultValue={store}
        />
      </FormField>
      <FormField label="Client ID">
        <Input name="clientId" autoComplete="off" spellCheck={false} required maxLength={200} />
      </FormField>
      <FormField label="Client secret">
        <Input name="clientSecret" type="password" autoComplete="new-password" required maxLength={200} />
      </FormField>
    </>
  );
}

/** The address and keys a WooCommerce shop needs. */
export function WooFields({ store }: { store?: string }) {
  return (
    <>
      <FormField label="Shop address">
        <Input
          name="store"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          required
          maxLength={500}
          placeholder="myshop.com"
          defaultValue={store}
        />
      </FormField>
      <FormField label="Consumer key" hint="Starts with ck_">
        <Input name="consumerKey" autoComplete="off" spellCheck={false} required maxLength={200} />
      </FormField>
      <FormField label="Consumer secret" hint="Starts with cs_">
        <Input name="consumerSecret" type="password" autoComplete="new-password" required maxLength={200} />
      </FormField>
    </>
  );
}
