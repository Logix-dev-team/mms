import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "../generated/prisma/client.ts";

export const sql = Prisma.sql;
export type Sql = Prisma.Sql;

export function createDb(url: string) {
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: url }),
    // Two orders for the same products wait for each other, so allow longer than Prisma's five seconds.
    transactionOptions: { maxWait: 10_000, timeout: 30_000 },
  });
}

export type Db = PrismaClient;
/** Takes a transaction, or the database itself. */
export type Tx = Prisma.TransactionClient;

/** Applies the migrations the database doesn't have yet, like `npx prisma migrate deploy`. */
export async function runMigrations(url: string) {
  const cli = fileURLToPath(import.meta.resolve("prisma/build/index.js"));
  await promisify(execFile)(process.execPath, [cli, "migrate", "deploy"], {
    cwd: fileURLToPath(new URL("../..", import.meta.url)),
    // Checkpoint is Prisma's check for updates.
    env: { ...process.env, DATABASE_URL: url, CHECKPOINT_DISABLE: "1" },
  });
}

/** Makes others who lock the same row wait until this transaction is done. Read the row after this, not before. */
export const lockRow = (tx: Tx, table: "workspaces" | "products" | "orders" | "transfers", id: string) =>
  tx.$queryRaw`select id from ${Prisma.raw(table)} where id = ${id} for update`;

/** Text to search for as it is, where % and _ would otherwise stand for anything. */
export const literal = (text: string) => text.replace(/[\\%_]/g, "\\$&");
/** A condition for text that contains `text`, in any case. */
export const containing = (text: string) => ({ contains: literal(text), mode: "insensitive" as const });

/** `name` is a value of the product's color option, or just describes a product that has none. */
export type ProductColor = { name: string; hex: string; image: string | null };
// Prisma only knows that these two columns hold JSON. Nothing but our own checked input is ever saved there.
export const colorsOf = (product: { colors: Prisma.JsonValue }) => product.colors as ProductColor[];
export const optionsOf = (variant: { options: Prisma.JsonValue }) => variant.options as Record<string, string>;
