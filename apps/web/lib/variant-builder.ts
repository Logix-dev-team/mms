export const MAX_VARIANTS = 200;

/** A way the product varies besides its color, such as size, with every value any color comes in. */
export type Option = { id: number; name: string; values: string[] };

/** What the rows of one color start with, and the sizes it doesn't come in. */
export type ColorGroup = {
  id: number;
  name: string;
  /** Unset until picked by hand; the name decides until then. */
  hex?: string;
  image: string | null;
  price: string;
  stock: string;
  /** Values this color isn't made in, as given by valueKey. */
  off: string[];
};

export const valueKey = (option: Option, value: string) => `${option.id}:${value}`;

/** Ready-made sizes, as the big marketplaces name them. */
export const sizeRanges = [
  { label: "Clothing", values: ["XS", "S", "M", "L", "XL", "XXL", "3XL"] },
  { label: "Shoes (EU)", values: ["36", "37", "38", "39", "40", "41", "42", "43", "44", "45"] },
  { label: "Waist (inches)", values: ["28", "30", "32", "34", "36", "38", "40"] },
  { label: "Kids", values: ["2-3Y", "4-5Y", "6-7Y", "8-9Y", "10-11Y", "12-13Y"] },
  { label: "One size", values: ["One size"] },
];

/** Every combination of values, e.g. S/Cotton, S/Linen, M/Cotton, M/Linen. */
export const combinations = (lists: string[][]) =>
  lists.reduce<string[][]>((rows, values) => rows.flatMap((row) => values.map((value) => [...row, value])), [[]]);

/** Adds the new ones of a comma-separated list, ignoring case. */
export function addValues(values: string[], text: string) {
  const next = [...values];
  for (const value of text.split(",").map((v) => v.trim().slice(0, 60))) {
    if (value && !next.some((v) => v.toLowerCase() === value.toLowerCase())) next.push(value);
  }
  return next;
}

const code = (text: string, length: number) =>
  text
    .normalize("NFKD")
    .replace(/[^a-z0-9]/gi, "")
    .slice(0, length)
    .toUpperCase();

/** A starting SKU from the product name: "Classic Cotton Tee" gives "CLA-COT-TEE". */
export const suggestBaseSku = (name: string) =>
  name
    .split(/\s+/)
    .map((word) => code(word, 3))
    .filter(Boolean)
    .slice(0, 3)
    .join("-");

/** One SKU per combination, numbered where shortened values collide (Navy blue, Navy black). */
export function suggestSkus(base: string, rows: string[][]) {
  const used = new Set<string>();
  return rows.map((values, i) => {
    const stem = [base, ...values.map((v) => code(v, 4) || String(i + 1))].filter(Boolean).join("-");
    let sku = stem;
    for (let n = 2; used.has(sku.toLowerCase()); n++) sku = `${stem}-${n}`;
    used.add(sku.toLowerCase());
    return sku;
  });
}
