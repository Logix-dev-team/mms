import Link from "next/link";
import { Logo } from "@/components/logo";
import { MobileMenu } from "@/components/site/mobile-menu";
import { features } from "@/lib/site";

const pages = [
  { href: "/features", label: "Features" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/pricing", label: "Pricing" },
  { href: "/questions", label: "Questions" },
  { href: "/contact", label: "Contact" },
];
const footer = [
  { title: "Features", links: features.map(({ slug, label }) => ({ href: `/features/${slug}`, label })) },
  { title: "Stoklix", links: [...pages.slice(1), { href: "/about", label: "About us" }] },
  {
    title: "Account and legal",
    links: [
      { href: "/portal/login", label: "Sign in" },
      { href: "/portal/signup", label: "Create account" },
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
    ],
  },
];

/** The public website. It doesn't need the API, so it stays up when the portal doesn't. */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="bg-white text-[17px] text-night">
      <header className="border-b border-night/10">
        <div className="mx-auto flex max-w-7xl items-center gap-5 px-5 py-4 sm:px-8 text-[15px] font-medium whitespace-nowrap">
          <Link href="/" className="mr-auto">
            <Logo className="h-7 sm:h-8" />
          </Link>
          <nav aria-label="Main" className="mr-3 flex gap-7 max-lg:hidden">
            {pages.map(({ href, label }) => (
              <Link key={href} href={href} className="hover:text-link">
                {label}
              </Link>
            ))}
          </nav>
          {/* Goes straight to the dashboard for someone who is signed in. */}
          <a href="/portal/login" className="hover:text-link">
            Sign in
          </a>
          <a
            href="/portal/signup"
            className="rounded-lg bg-night px-4 py-2.5 text-white hover:bg-night/85 max-sm:hidden"
          >
            Create account
          </a>
          <MobileMenu pages={[...pages, { href: "/portal/signup", label: "Create account" }]} />
        </div>
      </header>
      {children}
      <footer className="border-t border-night/10">
        <div className="mx-auto flex max-w-7xl flex-wrap items-start justify-between gap-x-12 gap-y-10 px-5 py-14 sm:px-8 text-[15px]">
          <div>
            <Logo />
            <p className="mt-4 max-w-sm text-night/70">
              A product of Logix Contact, Dubai. Not affiliated with Amazon, Noon or Shopify, whose names and logos
              belong to them.
            </p>
          </div>
          <div className="flex flex-wrap gap-x-16 gap-y-8">
            {footer.map(({ title, links }) => (
              <nav key={title} aria-label={title}>
                <p className="font-semibold">{title}</p>
                <ul className="mt-3 space-y-2.5 text-night/75">
                  {links.map(({ href, label }) => (
                    <li key={href}>
                      <Link href={href} className="hover:text-night hover:underline">
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
