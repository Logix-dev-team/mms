import type { Metadata } from "next";
import { Archivo, DM_Sans } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const dmSans = DM_Sans({ variable: "--font-dm-sans", subsets: ["latin"] });
/** For headings on the website. */
const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], preload: false });

export const metadata: Metadata = {
  title: { default: "Stoklix", template: "%s · Stoklix" },
  metadataBase: new URL(siteUrl),
  description: "Marketplaces, products, variants and stock.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${dmSans.variable} ${archivo.variable}`}>
      <body>
        <TooltipProvider>{children}</TooltipProvider>
        <Toaster position="bottom-right" />
      </body>
    </html>
  );
}
