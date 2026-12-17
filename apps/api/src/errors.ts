import { Prisma } from "./generated/prisma/client.ts";

export class HttpError extends Error {
  constructor(
    readonly statusCode: number,
    message: string,
  ) {
    super(message);
  }
}

export const notFound = (what: string) => new HttpError(404, `${what} not found.`);
export const conflict = (message: string) => new HttpError(409, message);

const constraintMessages: Record<string, string> = {
  users_email_unique: "Another account already uses that email.",
  roles_name_unique: "This workspace already has a role with that name.",
  members_role_id_roles_id_fk: "Members still have this role. Give them another one first.",
  invites_role_id_roles_id_fk: "An open invite uses this role. Withdraw the invite first.",
  marketplaces_name_unique: "A marketplace with this name already exists.",
  variants_sku_unique: "That SKU is already used in this marketplace.",
  variants_options_unique: "This product already has a variant with the same options.",
  orders_reference_unique: "This marketplace already has an order with that order number.",
  orders_marketplace_id_marketplaces_id_fk: "This marketplace has orders, so it can't be deleted.",
  campaigns_marketplace_id_marketplaces_id_fk:
    "This marketplace has ad campaigns. Delete them before deleting the marketplace.",
  campaigns_name_unique: "This marketplace already has a campaign with that name.",
  products_marketplace_id_marketplaces_id_fk:
    "This marketplace still has products. Delete them before deleting the marketplace.",
};

/** Turns a database constraint failure into a 409 the user can act on. */
export function fromDatabaseError(error: unknown): HttpError | undefined {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return;
  const { cause } = (error.meta?.driverAdapterError ?? {}) as {
    cause?: { originalCode?: string; constraint?: { index?: string } };
  };
  const message = constraintMessages[cause?.constraint?.index ?? ""];
  if (message) return conflict(message);
  if (cause?.originalCode === "22003") return conflict("That would exceed the largest stock level supported.");
}

/** Something a connected store said no to, in words for the person who connected it. */
export class StoreError extends HttpError {
  constructor(message: string) {
    super(400, message);
  }
}
