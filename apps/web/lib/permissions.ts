import type { Permission } from "./types";

type Item = { key: Permission; label: string; hint?: string; needs?: Permission[] };

/** Every permission, in plain words. `needs` is added by the API too, in its permissions.ts. */
export const permissionGroups: { label: string; items: Item[] }[] = [
  {
    label: "Products and stock",
    items: [
      { key: "products.view", label: "See products and stock", hint: "Dashboard, marketplaces, inventory and products" },
      { key: "products.manage", label: "Add, edit and delete products", needs: ["products.view"] },
      { key: "stock.manage", label: "Change and move stock", needs: ["products.view"] },
      { key: "marketplaces.manage", label: "Add, edit and delete marketplaces", needs: ["products.view"] },
    ],
  },
  {
    label: "Orders",
    items: [
      { key: "orders.view", label: "See orders", hint: "Includes customers' names, phones and addresses" },
      { key: "orders.manage", label: "Add and update orders", needs: ["orders.view", "products.view"] },
    ],
  },
  {
    label: "Advertising",
    items: [
      { key: "ads.view", label: "See campaigns" },
      { key: "ads.manage", label: "Add campaigns and enter results", needs: ["ads.view"] },
    ],
  },
  {
    label: "Money and reports",
    items: [
      { key: "sales.view", label: "See revenue, costs and profit", hint: "Selling prices and the totals of orders show without it" },
      { key: "reports.download", label: "Download reports", hint: "Only of what the role can see" },
    ],
  },
  {
    label: "Workspace",
    items: [
      { key: "settings.manage", label: "Change the name, logo and defaults" },
      { key: "members.manage", label: "Manage members and roles", hint: "Can't give more than they have themselves" },
    ],
  },
];

const items = permissionGroups.flatMap((g) => g.items);
export const permissionCount = items.length;

/** Ticks or clears one, along with what it needs or what needs it. */
export function toggle(chosen: Permission[], key: Permission, on: boolean): Permission[] {
  if (on) return [...new Set([...chosen, key, ...(items.find((i) => i.key === key)?.needs ?? [])])];
  return chosen.filter((c) => c !== key && !items.find((i) => i.key === c)?.needs?.includes(key));
}
