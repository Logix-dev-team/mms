import type { Metadata } from "next";

// Only the website is for search engines.
export const metadata: Metadata = { robots: { index: false } };

export default function PortalLayout({ children }: LayoutProps<"/portal">) {
  return children;
}
