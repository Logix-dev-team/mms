import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ProductSummary } from "@/lib/types";
import { Dropdown, FormField } from "./shared";

export const statusChoices = [
  { value: "active", label: "Active" },
  { value: "draft", label: "Draft" },
  { value: "archived", label: "Archived" },
];

/** The descriptive fields shared by the new and edit product forms. */
export function ProductDetailsFields({ product }: { product?: ProductSummary }) {
  return (
    <>
      <FormField label="Description (optional)">
        <Textarea name="description" rows={3} maxLength={5000} defaultValue={product?.description} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField label="Brand (optional)">
          <Input name="brand" maxLength={200} defaultValue={product?.brand} />
        </FormField>
        <FormField label="Category (optional)">
          <Input name="category" maxLength={200} defaultValue={product?.category} />
        </FormField>
        <FormField label="Status">
          <Dropdown
            name="status"
            choices={statusChoices.filter((s) => product || s.value !== "archived")}
            defaultValue={product?.status ?? "active"}
          />
        </FormField>
      </div>
    </>
  );
}

export function readProductDetails(form: FormData) {
  return {
    name: String(form.get("name")),
    description: String(form.get("description")),
    brand: String(form.get("brand")),
    category: String(form.get("category")),
    status: String(form.get("status")),
  };
}
