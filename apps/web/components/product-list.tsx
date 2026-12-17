import Link from "next/link";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { get } from "@/lib/server-api";
import type { ListedProduct, Marketplace, Page } from "@/lib/types";
import { Pagination } from "./pagination";
import { ProductFilters } from "./product-filters";
import { ProductTable } from "./product-table";

const filterKeys = ["q", "marketplace", "color", "size", "stock", "status"];

/** Filters and a page of products with a row per SKU: every marketplace's, or one's when `marketplace` is given. */
export async function ProductList({
  path,
  marketplace,
  marketplaces,
  searchParams,
}: {
  path: string;
  marketplace?: string;
  /** Offered as a filter, and shown as logos on each row, when the list covers every marketplace. */
  marketplaces?: Marketplace[];
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const query = new URLSearchParams();
  for (const key of [...filterKeys, "page"]) {
    const value = searchParams[key];
    if (typeof value === "string" && value) query.set(key, value);
  }
  const apiQuery = new URLSearchParams(query);
  if (marketplace) apiQuery.set("marketplace", marketplace);
  const [{ items, ...paging }, choices] = await Promise.all([
    get<Page<ListedProduct>>(`/products?${apiQuery}`),
    get<{ colors: string[]; sizes: string[] }>("/products/filters"),
  ]);

  return (
    <>
      <ProductFilters {...choices} marketplaces={marketplaces} />
      {items.length ? (
        <ProductTable items={items} marketplaces={marketplaces} />
      ) : (
        <NoProducts
          filtered={filterKeys.some((key) => query.has(key))}
          inMarketplace={Boolean(marketplace)}
          path={path}
        />
      )}
      <Pagination
        {...paging}
        href={(page) => {
          const next = new URLSearchParams(query);
          next.set("page", String(page));
          return `${path}?${next}`;
        }}
      />
    </>
  );
}

function NoProducts({ filtered, inMarketplace, path }: { filtered: boolean; inMarketplace: boolean; path: string }) {
  return (
    <Empty className="mt-4 border bg-card py-12">
      <EmptyHeader>
        <EmptyTitle>{filtered ? "No products match" : "No products yet"}</EmptyTitle>
        <EmptyDescription>
          {filtered ? (
            <>
              Try a different search, or <Link href={path}>clear the filters</Link>.
            </>
          ) : inMarketplace ? (
            "Add a product with its variants and opening stock to start tracking it."
          ) : (
            "Open a marketplace to add its first product."
          )}
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
