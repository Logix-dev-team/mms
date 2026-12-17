"use client";

import { ImagePlus, X } from "lucide-react";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { send } from "@/lib/client-api";
import { guessHex } from "@/lib/colors";
import type { ProductColor } from "@/lib/types";
import { Thumb } from "./shared";

const MAX_SIDE = 1600;
const MAX_IMAGES = 8;

/** Phone photos are far larger than any screen here needs, so they are scaled down before sending. */
async function shrink(file: File) {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error(`${file.name} can't be read as an image. Try a JPG, PNG or WebP.`);
  });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.85));
  return blob ?? file;
}

export type Uploader = ReturnType<typeof useUploader>;

/** One per form, so its save button can wait until every upload has finished. */
export function useUploader() {
  const [pending, setPending] = useState(0);
  const [error, setError] = useState<string>();
  async function upload(file: File) {
    setPending((n) => n + 1);
    setError(undefined);
    try {
      const body = new FormData();
      body.append("file", await shrink(file));
      return (await send<{ path: string }>("POST", "/uploads", body)).path;
    } catch (e) {
      setError(e instanceof Error ? e.message : "The image couldn't be uploaded.");
    } finally {
      setPending((n) => n - 1);
    }
  }
  return { upload, error, uploading: pending > 0 };
}

const addTile =
  "grid cursor-pointer place-items-center rounded-lg border border-dashed border-foreground/30 bg-muted text-muted-foreground hover:border-primary hover:bg-accent hover:text-foreground focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring";

/** A product's pictures. The first one is the main image. */
export function ImagePicker({
  images,
  onChange,
  uploader,
}: {
  images: string[];
  onChange: (images: string[]) => void;
  uploader: Uploader;
}) {
  async function add(files: File[]) {
    let next = images;
    for (const file of files.slice(0, MAX_IMAGES - images.length)) {
      const path = await uploader.upload(file);
      if (!path) break;
      next = [...next, path];
      onChange(next);
    }
  }

  return (
    <fieldset>
      <legend className="mb-2 text-sm leading-snug font-medium">Images (optional)</legend>
      <div className="flex flex-wrap gap-3">
        {images.map((image, i) => (
          <div key={image} className="relative w-24">
            <Thumb src={image} name="" className="size-24" />
            <Button
              variant="outline"
              size="icon-xs"
              type="button"
              aria-label={`Remove image ${i + 1}`}
              disabled={uploader.uploading}
              className="absolute -top-2 -right-2 shadow-sm hover:text-destructive"
              onClick={() => onChange(images.filter((other) => other !== image))}
            >
              <X size={14} />
            </Button>
            {i === 0 ? (
              <p className="mt-1 text-center text-[13px] text-muted-foreground">Main image</p>
            ) : (
              <Button
                variant="link"
                size="xs"
                type="button"
                disabled={uploader.uploading}
                className="mt-1 w-full"
                onClick={() => onChange([image, ...images.filter((other) => other !== image)])}
              >
                Make main
              </Button>
            )}
          </div>
        ))}
        {images.length < MAX_IMAGES && (
          <label className={`${addTile} size-24 text-center text-[13px]`}>
            <input
              type="file"
              multiple
              accept="image/*"
              disabled={uploader.uploading}
              className="sr-only"
              onChange={(e) => {
                add([...(e.target.files ?? [])]);
                e.target.value = "";
              }}
            />
            <span className="grid justify-items-center gap-1">
              <ImagePlus size={20} />
              {uploader.uploading ? "Uploading…" : "Add images"}
            </span>
          </label>
        )}
      </div>
    </fieldset>
  );
}

/** The picture of a product in one color, or a button to add it. */
export function ColorImage({
  color,
  onChange,
  uploader,
}: {
  color: { name: string; image: string | null };
  onChange: (image: string | null) => void;
  uploader: Uploader;
}) {
  return color.image ? (
    <>
      <Thumb src={color.image} name={color.name} className="size-10" />
      <Button
        variant="destructive"
        size="sm"
        type="button"

        onClick={() => onChange(null)}
      >
        Remove image
      </Button>
    </>
  ) : (
    <label className={`${addTile} h-10 px-3 text-sm`}>
      <input
        type="file"
        accept="image/*"
        disabled={uploader.uploading}
        aria-label={`Add an image of ${color.name}`}
        className="sr-only"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          const image = file && (await uploader.upload(file));
          if (image) onChange(image);
        }}
      />
      <span className="flex items-center gap-1.5">
        <ImagePlus size={16} />
        Add image
      </span>
    </label>
  );
}

/** Sets how one color looks: its shade and, if wanted, a picture of the product in it. */
export function ColorRow({
  color,
  onChange,
  uploader,
}: {
  color: ProductColor;
  onChange: (color: ProductColor) => void;
  uploader: Uploader;
}) {
  return (
    <div className="flex items-center gap-3">
      <input
        type="color"
        aria-label={`Shade of ${color.name}`}
        value={color.hex}
        onChange={(e) => onChange({ ...color, hex: e.target.value })}
        className="color-input"
      />
      <span className="min-w-0 flex-1 truncate font-medium">{color.name}</span>
      <ColorImage color={color} onChange={(image) => onChange({ ...color, image })} uploader={uploader} />
    </div>
  );
}

export type SingleColor = { name: string; hex?: string };
const singleHex = (color: SingleColor) => color.hex ?? guessHex(color.name);
export const singleColorBody = (color: SingleColor): ProductColor[] =>
  color.name.trim() ? [{ name: color.name.trim(), hex: singleHex(color), image: null }] : [];

/** The color of a product that has no color option. Leaving the name empty means no color. */
export function SingleColorField({ color, onChange }: { color: SingleColor; onChange: (color: SingleColor) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm leading-snug font-medium">Color (optional)</legend>
      <div className="flex items-center gap-3">
        <input
          type="color"
          aria-label="Shade"
          value={singleHex(color)}
          onChange={(e) => onChange({ ...color, hex: e.target.value })}
          className="color-input"
        />
        <Input
          aria-label="Color name"
          placeholder="Navy"
          maxLength={60}
          value={color.name}
          onChange={(e) => onChange({ ...color, name: e.target.value })}
        />
      </div>
    </fieldset>
  );
}
