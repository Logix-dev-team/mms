import { lookup } from "node:dns";
import { request } from "node:https";
import { BlockList, isIP } from "node:net";
import { StoreError } from "./errors.ts";

const MAX_BYTES = 30 * 1024 * 1024;

/** This machine and the network it is in. */
const inside = new BlockList();
/** Kept apart, as one list would take ::ffff:0:0/96 to mean every IPv4 address. */
const insideV6 = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  inside.addSubnet(net, bits, "ipv4");
}
for (const [net, bits] of [
  ["::", 127],
  ["::ffff:0:0", 96],
  ["64:ff9b::", 96],
  ["2002::", 16],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
] as const) {
  insideV6.addSubnet(net, bits, "ipv6");
}
export const isPublic = (address: string) => {
  const family = isIP(address);
  if (family === 4) return !inside.check(address);
  return family === 6 && !insideV6.check(address, "ipv6");
};

export type Answer = { status: number; headers: Record<string, string | string[] | undefined>; text: string };

/**
 * Reads an address somebody typed in. It can't be used to reach the inside of our own network: only https on its usual
 * port, and only where the name leads to a public address at the moment of connecting. Doesn't follow forwards, which
 * could lead elsewhere with the shop's keys.
 */
export function publicGet(address: string, headers: Record<string, string>): Promise<Answer> {
  const url = new URL(address);
  if (url.protocol !== "https:" || url.port || isIP(url.hostname.replace(/^\[|\]$/g, ""))) {
    throw new StoreError("The shop needs a normal web address that starts with https.");
  }
  return new Promise((resolve, reject) => {
    const req = request(
      url,
      {
        headers,
        signal: AbortSignal.timeout(30_000),
        lookup: (host, options, done) =>
          lookup(host, { ...options, all: true }, (error, found) => {
            if (error) return done(error, "", 0);
            if (!found.length || !found.every((f) => isPublic(f.address))) {
              return done(new StoreError("This address isn't on the public internet."), "", 0);
            }
            if (options.all) return (done as unknown as (e: null, all: typeof found) => void)(null, found);
            done(null, found[0]!.address, found[0]!.family);
          }),
      },
      (res) => {
        const parts: Buffer[] = [];
        let size = 0;
        res.on("data", (part: Buffer) => {
          size += part.length;
          if (size > MAX_BYTES) req.destroy(new StoreError("The shop sent more than Stoklix can read at once."));
          else parts.push(part);
        });
        res.on("end", () =>
          resolve({ status: res.statusCode ?? 0, headers: res.headers, text: Buffer.concat(parts).toString("utf8") }),
        );
        res.on("error", reject);
      },
    );
    req.on("error", reject);
    req.end();
  });
}
