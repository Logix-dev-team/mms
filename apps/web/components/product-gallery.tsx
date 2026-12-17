"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Thumb } from "./shared";
import { Swatch } from "./swatch";

type Color = { name: string; hex?: string; image: string | null };

/** The product's pictures. Picking a color shows its picture, if it has one. */
export function ProductGallery({ name, images, colors }: { name: string; images: string[]; colors: Color[] }) {
  const all = [...new Set([...images, ...colors.flatMap((c) => c.image ?? [])])];
  const [picked, setPicked] = useState<string>();
  const shown = picked && all.includes(picked) ? picked : (all[0] ?? null);

  return (
    <div className="w-full shrink-0 md:w-72">
      <Thumb src={shown} name={name} className="aspect-square w-full rounded-xl text-6xl max-md:aspect-4/3" />
      {all.length > 1 && (
        <div className="mt-3 grid grid-cols-5 gap-2">
          {all.map((image, i) => {
            const color = colors.find((c) => c.image === image);
            return (
              <button
                key={image}
                aria-label={color ? `Show ${color.name}` : `Show image ${i + 1}`}
                title={color?.name}
                aria-pressed={image === shown}
                className={cn(
                  "relative rounded-lg outline-offset-1 focus-visible:outline-2",
                  image === shown && "outline-2 outline-primary",
                )}
                onClick={() => setPicked(image)}
              >
                <Thumb src={image} name={name} className="aspect-square w-full" />
                {color && <Swatch hex={color.hex} className="absolute right-1 bottom-1 size-3 ring-2 ring-card" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
