import {
  ChartColumnIncreasing,
  House,
  Megaphone,
  Package,
  Settings,
  ShoppingCart,
  Store,
  Tag,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import type { Permission } from "./types";

type Section = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Shown to those with any of these. Everyone sees it when left out. */
  needs?: Permission[];
};

/** The main menu, in order. */
export const sections: Section[] = [
  { href: "/portal", label: "Dashboard", icon: House, needs: ["products.view"] },
  { href: "/portal/marketplaces", label: "Marketplaces", icon: Store, needs: ["products.view"] },
  { href: "/portal/activity", label: "Inventory & Stock", icon: Package, needs: ["products.view"] },
  { href: "/portal/orders", label: "Orders", icon: ShoppingCart, needs: ["orders.view"] },
  { href: "/portal/products", label: "Products & SKUs", icon: Tag, needs: ["products.view"] },
  { href: "/portal/advertising", label: "PPC & Advertising", icon: Megaphone, needs: ["ads.view"] },
  { href: "/portal/sales", label: "Sales & Revenue", icon: ChartColumnIncreasing, needs: ["sales.view"] },
  { href: "/portal/reports", label: "Reports & Growth", icon: TrendingUp, needs: ["sales.view", "reports.download"] },
  { href: "/portal/settings", label: "Settings", icon: Settings },
];

export const sectionsFor = (permissions: Permission[]) =>
  sections.filter((s) => !s.needs || s.needs.some((p) => permissions.includes(p)));
