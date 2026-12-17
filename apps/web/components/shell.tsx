"use client";

import { Search, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { number } from "@/lib/format";
import { sectionsFor } from "@/lib/sections";
import type { Marketplace } from "@/lib/types";
import { ChannelLogo } from "./channel";
import { WorkspaceBrand, WorkspaceIcon } from "./brand";
import { Can, useCan, useMe } from "./me-provider";
import { UserMenu } from "./user-menu";

export function Shell({
  marketplaces,
  menuOpen,
  children,
}: {
  marketplaces: Marketplace[];
  /** Whether the sidebar starts expanded. It remembers the last choice in a cookie. */
  menuOpen: boolean;
  children: ReactNode;
}) {
  const toRestock = marketplaces.reduce((n, m) => n + m.lowCount + m.outCount, 0);

  return (
    <SidebarProvider defaultOpen={menuOpen}>
      <Button asChild className="fixed top-3 left-3 z-30 -translate-y-20 focus-visible:translate-y-0">
        <a href="#content">Skip to content</a>
      </Button>
      <AppSidebar marketplaces={marketplaces} />
      <SidebarInset id="content" tabIndex={-1} className="min-w-0 bg-muted outline-none">
        <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center gap-2 border-b bg-background px-3 sm:gap-3 sm:px-5">
          <SidebarTrigger size="icon" title="Show or hide the menu (⌘B or Ctrl+B)" />
          <Can do="products.view">
            <ProductSearch />
          </Can>
          <div className="ml-auto flex items-center gap-2">
            {toRestock > 0 && (
              <Button asChild variant="outline" title="See what to restock">
                <Link href="/portal#restock">
                  <TriangleAlert aria-hidden />
                  <span className="tabular-nums">{number(toRestock)}</span>
                  <span className="max-sm:sr-only">to restock</span>
                </Link>
              </Button>
            )}
            <UserMenu />
          </div>
        </header>
        <div className="mx-auto w-full max-w-7xl px-4 py-7 sm:px-6">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}

function ProductSearch() {
  const router = useRouter();
  const params = useSearchParams();
  const current = usePathname() === "/portal/products" ? (params.get("q") ?? "") : "";
  return (
    <form
      role="search"
      className="w-full max-w-md min-w-0"
      onSubmit={(e) => {
        e.preventDefault();
        const q = String(new FormData(e.currentTarget).get("q")).trim();
        router.push(q ? `/portal/products?${new URLSearchParams({ q })}` : "/portal/products");
      }}
    >
      <InputGroup className="rounded-md bg-muted">
        <InputGroupAddon className="pl-3">
          <Search aria-hidden />
        </InputGroupAddon>
        <InputGroupInput
          key={current}
          name="q"
          type="search"
          defaultValue={current}
          aria-label="Search all products"
          placeholder="Search products or SKUs"
        />
      </InputGroup>
    </form>
  );
}

function AppSidebar({ marketplaces }: { marketplaces: Marketplace[] }) {
  const pathname = usePathname();
  const { workspace, permissions } = useMe();
  const can = useCan();
  const { setOpenMobile } = useSidebar();
  useEffect(() => setOpenMobile(false), [pathname, setOpenMobile]);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-16 justify-center border-b px-4 group-data-[collapsible=icon]:px-2">
        <Link href="/portal" className="w-fit" aria-label={`${workspace.name}, go to the dashboard`}>
          <WorkspaceBrand className="group-data-[collapsible=icon]:hidden" />
          <WorkspaceIcon className="hidden size-8 group-data-[collapsible=icon]:block" />
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label="Main">
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                {sectionsFor(permissions).map(({ href, label, icon: Icon }) => {
                  // Pages under a section, such as a product's, belong to it. A marketplace's own page has its own link, below.
                  const active =
                    pathname === href || (["/portal/products", "/portal/orders", "/portal/activity", "/portal/settings"].includes(href) && pathname.startsWith(`${href}/`));
                  return (
                    <SidebarMenuItem key={href}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        tooltip={label}
                        className="h-9 gap-3 rounded-md px-3 text-foreground/75 data-active:font-semibold data-active:text-foreground data-active:[&_svg]:text-beam [&_svg]:size-4.5 group-data-[collapsible=icon]:[&_svg]:size-4"
                      >
                        <Link href={href} aria-current={pathname === href ? "page" : active ? "true" : undefined}>
                          <Icon aria-hidden />
                          <span>{label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          {marketplaces.length > 0 && can("products.view") && (
            <SidebarGroup>
              <SidebarGroupLabel>Your marketplaces</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu className="gap-1">
                  {marketplaces.map((m) => {
                    const active = pathname.startsWith(`/portal/marketplaces/${m.id}`);
                    const restock = m.lowCount + m.outCount;
                    return (
                      <SidebarMenuItem key={m.id}>
                        <SidebarMenuButton asChild isActive={active} tooltip={m.name}>
                          <Link href={`/portal/marketplaces/${m.id}`} aria-current={active ? "page" : undefined}>
                            <ChannelLogo channel={m.channel} className="size-4" />
                            <span className={restock ? "pr-8" : ""}>{m.name}</span>
                          </Link>
                        </SidebarMenuButton>
                        {restock > 0 && (
                          <SidebarMenuBadge title={`${restock} to restock`} className="font-medium text-low-text">
                            {number(restock)}
                            <span className="sr-only"> to restock</span>
                          </SidebarMenuBadge>
                        )}
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}
        </nav>
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
