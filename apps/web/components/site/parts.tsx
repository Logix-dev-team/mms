import { getImageProps } from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Feature } from "@/lib/site";
import { cn } from "@/lib/utils";

/** The width every part of the website keeps to. */
export const wide = "mx-auto max-w-7xl px-5 sm:px-8";

const button = "inline-flex h-12 items-center justify-center rounded-lg px-6 text-base font-semibold transition-colors";

/** The button that matters most on a page. */
export const MainButton = ({ className }: { className?: string }) => (
  <a href="/portal/signup" className={cn(button, "bg-beam text-night hover:bg-[#ff8640]", className)}>
    Create your account
  </a>
);

export const SecondButton = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className={cn(button, "border border-night/25 hover:border-night hover:bg-mist")}>
    {children}
  </Link>
);

export const TextLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link
    href={href}
    className="mt-6 inline-block font-semibold text-link underline decoration-link/35 underline-offset-4 hover:decoration-link"
  >
    {children}
  </Link>
);

export const Heading = ({ children, className }: { children: ReactNode; className?: string }) => (
  <h2 className={cn("max-w-2xl font-display text-[clamp(1.85rem,3.4vw,2.75rem)] leading-[1.1]", className)}>{children}</h2>
);

/** The first words of every page but the home page. */
export function PageTop({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <section className={cn(wide, "pt-14 pb-12 sm:pt-20 sm:pb-16")}>
      <h1 className="max-w-4xl font-display text-[clamp(2.4rem,5vw,4rem)] leading-[1.04] text-balance">{title}</h1>
      <p className="mt-6 max-w-xl text-lg leading-relaxed text-night/75 sm:text-xl">{text}</p>
      {children}
    </section>
  );
}

/** A page of the portal. Phones get a picture of the portal on a phone, so that it can be read. */
export function Screenshot({ shot, label, priority }: { shot: string; label: string; priority?: boolean }) {
  const common = { alt: `The ${label} page of the portal, with sample data`, priority };
  const phone = getImageProps({ ...common, src: `/product/${shot}-phone.webp`, width: 780, height: 1440, sizes: "90vw" });
  const { props } = getImageProps({
    ...common,
    src: `/product/${shot}.webp`,
    width: 2560,
    height: 1600,
    sizes: "(min-width: 1280px) 1180px, 92vw",
  });
  return (
    <picture>
      <source media="(max-width: 639px)" srcSet={phone.props.srcSet} sizes="90vw" width={780} height={1440} />
      <img {...props} className="block h-auto w-full" />
    </picture>
  );
}

/** A screenshot standing in a field of navy, cut off at the bottom. */
export const Stage = ({ shot, label, priority }: { shot: string; label: string; priority?: boolean }) => (
  <div className="overflow-hidden rounded-2xl bg-night px-4 pt-4 sm:px-10 sm:pt-10 lg:px-14 lg:pt-14">
    <div className="max-h-[34rem] overflow-hidden rounded-t-xl bg-white sm:max-h-none">
      <Screenshot shot={shot} label={label} priority={priority} />
    </div>
  </div>
);

export const FeatureLinks = ({ features }: { features: Feature[] }) => (
  <ul className="grid gap-x-14 sm:grid-cols-2 lg:grid-cols-3">
    {features.map(({ slug, label, summary }) => (
      <li key={slug} className="border-t border-night/15 pt-5 pb-9">
        <Link href={`/features/${slug}`} className="text-lg font-semibold underline-offset-4 hover:underline">
          {label}
        </Link>
        <p className="mt-1.5 text-night/75">{summary}</p>
      </li>
    ))}
  </ul>
);

export function CallToAction() {
  return (
    <section className={cn(wide, "pb-20 sm:pb-28")}>
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-8 rounded-2xl bg-night px-6 py-12 text-white sm:px-14 sm:py-16">
        <div>
          <Heading>Start with your own products</Heading>
          <p className="mt-4 max-w-md text-lg text-white/75">
            Create a workspace, add a marketplace and a few SKUs, and see if it fits the way you work.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-7 gap-y-4">
          <MainButton className="focus-visible:outline-white!" />
          <Link href="/contact" className="font-semibold underline decoration-white/40 underline-offset-4 hover:decoration-white">
            Talk to us
          </Link>
        </div>
      </div>
    </section>
  );
}
