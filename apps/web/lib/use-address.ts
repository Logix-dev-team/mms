"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

/** Keeps a page's filters in its address. Any change goes back to the first page of a list. */
export function useAddress() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  function change(edit: (next: URLSearchParams) => void) {
    const next = new URLSearchParams(params);
    edit(next);
    next.delete("page");
    router.push(next.size ? `${pathname}?${next}` : pathname);
  }
  return {
    params,
    /** An empty value removes the key. */
    set: (key: string, value: string) => change((next) => (value ? next.set(key, value) : next.delete(key))),
    clear: (keys: string[]) => change((next) => keys.forEach((key) => next.delete(key))),
  };
}
