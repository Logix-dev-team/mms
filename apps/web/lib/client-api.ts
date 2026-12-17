"use client";

import { useState } from "react";

/** Calls the API, mostly to change something. Throws an Error whose message can be shown to the user. */
export async function send<T = void>(method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", path: string, body?: object): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    ...(body instanceof FormData
      ? { body }
      : body && { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
  }).catch(() => undefined);
  if (res?.status === 204) return undefined as T;
  const data = await res?.json().catch(() => undefined);
  if (!res?.ok)
    throw new Error(data?.message ?? "Can't reach the inventory server. Check that it's running, then try again.");
  return data;
}

/** Tracks one form's pending and error state. */
export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(undefined);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run };
}
