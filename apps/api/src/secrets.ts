import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

/**
 * Keeps what opens a seller's account unreadable in the database. `owner` is the id of the row it is stored in,
 * so that a copy in another row can't be opened.
 */
export function createVault(key: string) {
  const bytes = Buffer.from(key, "hex");
  if (bytes.length !== 32) throw new Error("SECRET_KEY must be 64 hexadecimal characters. Make one with: openssl rand -hex 32");
  return {
    lock(text: string, owner: string) {
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", bytes, iv).setAAD(Buffer.from(owner));
      const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
      return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
    },
    open(locked: string, owner: string) {
      const data = Buffer.from(locked, "base64");
      const decipher = createDecipheriv("aes-256-gcm", bytes, data.subarray(0, 12))
        .setAAD(Buffer.from(owner))
        .setAuthTag(data.subarray(12, 28));
      return Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString("utf8");
    },
  };
}

/** The key kept in a file, made the first time. Only this user can read it, and git ignores it. */
export function keyFrom(file: string) {
  if (!existsSync(file)) writeFileSync(file, randomBytes(32).toString("hex"), { mode: 0o600, flag: "wx" });
  return readFileSync(file, "utf8").trim();
}
export type Vault = ReturnType<typeof createVault>;
