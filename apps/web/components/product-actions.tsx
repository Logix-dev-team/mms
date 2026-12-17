"use client";

import { Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { send, useSubmit } from "@/lib/client-api";
import { guessHex, productColors } from "@/lib/colors";
import type { Product, ProductColor } from "@/lib/types";
import {
  ColorRow,
  ImagePicker,
  SingleColorField,
  singleColorBody,
  useUploader,
  type SingleColor,
} from "./image-inputs";
import { useCan } from "./me-provider";
import { ProductDetailsFields, readProductDetails } from "./product-details-fields";
import { DeleteButton, Modal, ErrorNote, FormField } from "./shared";

export function EditProductButton({ product }: { product: Product }) {
  const can = useCan();
  const [open, setOpen] = useState(false);
  if (!can("products.manage")) return null;
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Pencil aria-hidden /> Edit product
      </Button>
      {open && <EditProductDialog product={product} onClose={() => setOpen(false)} />}
    </>
  );
}

function EditProductDialog({ product, onClose }: { product: Product; onClose: () => void }) {
  const router = useRouter();
  const { busy, error, run } = useSubmit();
  const uploader = useUploader();
  const [images, setImages] = useState(product.images);
  const [colors, setColors] = useState<ProductColor[]>(() =>
    product.colorOption
      ? productColors(product, product.variants).map((c) => ({ ...c, hex: c.hex ?? guessHex(c.name) }))
      : [],
  );
  const [single, setSingle] = useState<SingleColor>(product.colors[0] ?? { name: "" });
  return (
    <Modal title="Edit product" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const body = {
            ...readProductDetails(new FormData(e.currentTarget)),
            images,
            colors: product.colorOption ? colors : singleColorBody(single),
          };
          run(async () => {
            await send("PATCH", `/products/${product.id}`, body);
            router.refresh();
            onClose();
          });
        }}
      >
        <FormField label="Product name">
          <Input name="name" required maxLength={200} defaultValue={product.name} />
        </FormField>
        <ImagePicker images={images} onChange={setImages} uploader={uploader} />
        {product.colorOption ? (
          <fieldset>
            <legend className="mb-2 text-sm leading-snug font-medium">Colors</legend>
            <div className="space-y-2">
              {colors.map((color) => (
                <ColorRow
                  key={color.name}
                  color={color}
                  uploader={uploader}
                  onChange={(changed) => setColors((all) => all.map((c) => (c.name === changed.name ? changed : c)))}
                />
              ))}
            </div>
          </fieldset>
        ) : (
          <SingleColorField color={single} onChange={setSingle} />
        )}
        <ProductDetailsFields product={product} />
        <ErrorNote>{error ?? uploader.error}</ErrorNote>
        <div className="flex gap-2 pt-1">
          <Button disabled={busy || uploader.uploading}>Save changes</Button>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </div>
        <div className="border-t pt-3">
          <DeleteButton
            label="Delete product"
            confirm={`Delete ${product.name}, its variants and its stock history? This can't be undone. To hide it and keep the history, set its status to Archived instead.`}
            disabled={busy}
            onDelete={() =>
              run(async () => {
                await send("DELETE", `/products/${product.id}`);
                router.push(`/portal/marketplaces/${product.marketplaceId}`);
                router.refresh();
              })
            }
          />
        </div>
      </form>
    </Modal>
  );
}
