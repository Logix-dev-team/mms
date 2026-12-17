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

type Section = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** What the page will be for. Set while it is still to be built; remove it once the section has its own page. */
  comingSoon?: string;
};

/** The main menu, in order. */
export const sections: Section[] = [
  { href: "/", label: "Dashboard", icon: House },
  { href: "/marketplaces", label: "Marketplaces", icon: Store },
  { href: "/activity", label: "Inventory & Stock", icon: Package },
  {
    href: "/orders",
    label: "Orders",
    icon: ShoppingCart,
    comingSoon: "See and manage the orders from all your marketplaces in one place.",
  },
  { href: "/products", label: "Products & SKUs", icon: Tag },
  {
    href: "/advertising",
    label: "PPC & Advertising",
    icon: Megaphone,
    comingSoon: "Track your ad campaigns, what they cost and the sales they bring in.",
  },
  {
    href: "/sales",
    label: "Sales & Revenue",
    icon: ChartColumnIncreasing,
    comingSoon: "Follow revenue, units sold and profit over time.",
  },
  {
    href: "/reports",
    label: "Reports & Growth",
    icon: TrendingUp,
    comingSoon: "Compare periods, spot trends and download reports.",
  },
  {
    href: "/settings",
    label: "Settings",
    icon: Settings,
    comingSoon: "Set up how the system works for your business.",
  },
];
