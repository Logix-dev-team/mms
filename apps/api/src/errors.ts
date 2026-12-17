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
  marketplaces_name_unique: "A marketplace with this name already exists.",
  variants_sku_unique: "That SKU is already used in this marketplace.",
  variants_options_unique: "This product already has a variant with the same options.",
  products_marketplace_id_marketplaces_id_fk:
    "This marketplace still has products. Delete them before deleting the marketplace.",
};

/** Turns a database constraint failure into a 409 the user can act on. */
export function fromDatabaseError(error: unknown): HttpError | undefined {
  for (let e = error; e instanceof Error; e = e.cause) {
    const { code, constraint } = e as Error & { code?: string; constraint?: string };
    if (constraint && constraintMessages[constraint]) return conflict(constraintMessages[constraint]);
    if (code === "22003") return conflict("That would exceed the largest stock level supported.");
  }
}
