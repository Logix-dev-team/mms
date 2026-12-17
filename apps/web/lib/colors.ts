import type { ProductColor, ProductSummary, Variant } from "./types";

/** Uploads are served by the API, through this app's /api path. */
export const imageSrc = (image: string) => (image.startsWith("/uploads/") ? `/api${image}` : image);

export const UNKNOWN_COLOR = "#9aa3af";

const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export const findColor = (colors: ProductColor[], name: string) => colors.find((c) => sameName(c.name, name));

/** The color a variant comes in: its name, and its look if that has been set. */
export function variantColor(product: ProductSummary, variant: Pick<Variant, "options">) {
  const name = product.colorOption && variant.options[product.colorOption];
  return name
    ? { name, hex: findColor(product.colors, name)?.hex, image: findColor(product.colors, name)?.image }
    : undefined;
}

export const mainImage = (product: ProductSummary) =>
  product.images[0] ?? product.colors.find((c) => c.image)?.image ?? null;

export const variantImage = (product: ProductSummary, variant: Pick<Variant, "options">) =>
  variantColor(product, variant)?.image ?? mainImage(product);

/** Every color of a product, including ones whose look hasn't been set. */
export function productColors(product: ProductSummary, variants: Variant[]) {
  if (!product.colorOption)
    return product.colors.map((c) => ({ name: c.name, hex: c.hex as string | undefined, image: c.image }));
  const names: string[] = [];
  for (const v of variants) {
    const name = v.options[product.colorOption];
    if (!names.some((n) => sameName(n, name))) names.push(name);
  }
  return names.map((name) => {
    const color = findColor(product.colors, name);
    return { name, hex: color?.hex, image: color?.image ?? null };
  });
}

/** Colors shops use most. Some, like burgundy, aren't names a browser knows. */
export const commonColors = [
  { name: "Black", hex: "#1c1c1e" },
  { name: "White", hex: "#ffffff" },
  { name: "Navy", hex: "#1f2f56" },
  { name: "Gray", hex: "#8a8f98" },
  { name: "Charcoal", hex: "#3b3f46" },
  { name: "Beige", hex: "#d9c7a8" },
  { name: "Brown", hex: "#6f4a2f" },
  { name: "Burgundy", hex: "#7a1f35" },
  { name: "Red", hex: "#c8202f" },
  { name: "Pink", hex: "#ef9fb8" },
  { name: "Royal blue", hex: "#2456c8" },
  { name: "Sky blue", hex: "#87c3ea" },
  { name: "Teal", hex: "#12807c" },
  { name: "Green", hex: "#2f8a4a" },
  { name: "Olive", hex: "#6b7036" },
  { name: "Purple", hex: "#6b3fa0" },
  { name: "Yellow", hex: "#f3c62f" },
  { name: "Orange", hex: "#ee7d27" },
];

let context: CanvasRenderingContext2D | null | undefined;

/** Reads a color from its name where it can: "Sky blue", "Matte black" and "Navy blue" all work. */
export function guessHex(name: string) {
  const common = commonColors.find((c) => sameName(c.name, name.trim()));
  if (common) return common.hex;
  if (typeof document === "undefined") return UNKNOWN_COLOR;
  context ??= document.createElement("canvas").getContext("2d");
  if (!context) return UNKNOWN_COLOR;
  const words = name
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);
  for (const candidate of [words.join(""), ...words]) {
    // An unrecognised value leaves fillStyle as it was.
    context.fillStyle = "#010203";
    context.fillStyle = candidate;
    if (context.fillStyle !== "#010203" && /^#[0-9a-f]{6}$/.test(context.fillStyle)) return context.fillStyle;
  }
  return UNKNOWN_COLOR;
}
