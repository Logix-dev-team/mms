import "server-only";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";

const base = process.env.API_URL ?? "http://127.0.0.1:4000";

/** Reads from the API as the signed-in user. Stock must be current, so nothing is cached. */
export async function get<T>(path: string): Promise<T> {
  const res = await fetch(base + path, { cache: "no-store", headers: { cookie: (await cookies()).toString() } });
  if (res.status === 401) redirect("/portal/login");
  if (res.status === 403) redirect("/portal/no-access");
  // 400 here means the id in the address isn't valid.
  if (res.status === 404 || res.status === 400) notFound();
  if (!res.ok) throw new Error(`API responded ${res.status} for ${path}`);
  return res.json();
}
