import Link from "next/link";
import { Logo } from "@/components/logo";
import { SiteFooter } from "@/components/site/footer";
import { MobileMenu } from "@/components/site/mobile-menu";
import { demoLink } from "@/lib/site";

const pages = [
  { href: "/features", label: "Features" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/pricing", label: "Pricing" },
  { href: "/questions", label: "FAQs" },
  { href: "/contact", label: "Contact" },
];

/** The public website. It doesn't need the API, so it stays up when the portal doesn't. */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="site min-h-screen overflow-x-clip text-[17px] text-night">
      {/* Glass that stays at the top while the page moves under it. */}
      <header className="sticky top-0 z-40 border-b border-glass/[0.06] bg-[#06070b]/70 backdrop-blur-xl backdrop-saturate-150">
        <div className="mx-auto flex h-[4.5rem] max-w-7xl items-center gap-2.5 px-4 min-[400px]:gap-4 min-[400px]:px-5 sm:gap-5 sm:px-8 text-[15px] font-medium whitespace-nowrap">
          <Link href="/" className="mr-auto min-w-0 shrink">
            <Logo className="h-[22px] min-[360px]:h-6 min-[400px]:h-7 sm:h-8" />
          </Link>
          <nav aria-label="Main" className="mr-3 flex gap-7 max-lg:hidden">
            {pages.map(({ href, label }) => (
              <Link key={href} href={href} className="text-night/70 transition-colors hover:text-night">
                {label}
              </Link>
            ))}
          </nav>
          {/* Accounts are set up with us after a demo, so there is no sign-in or sign-up here. */}
          <a
            href={demoLink}
            target="_blank"
            rel="noreferrer"
            className="group relative shrink-0 overflow-hidden rounded-full bg-night px-3.5 py-2 text-[14px] text-[#06070b] min-[400px]:px-4 min-[400px]:text-[15px] shadow-[0_8px_30px_-10px_rgb(255_106_19/0.7)] transition hover:bg-glass hover:shadow-[0_10px_34px_-8px_rgb(255_106_19/0.9)]"
          >
            <span aria-hidden className="absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-[#ff6a13]/25 to-transparent motion-safe:animate-[sweep_3.5s_ease-in-out_infinite]" />
            <span className="relative">Book a demo</span>
          </a>
          <MobileMenu pages={pages} />
        </div>
      </header>
      {children}
      <SiteFooter />
    </div>
  );
}
