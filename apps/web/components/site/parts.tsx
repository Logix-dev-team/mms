import { getImageProps } from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { demoLink } from "@/lib/site";
import { cn } from "@/lib/utils";
import { Reveal, ScrollIn } from "./motion";

/** The width every part of the website keeps to. */
export const wide = "mx-auto max-w-7xl px-5 sm:px-8";

const button =
  "inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold transition duration-300 active:scale-[0.98]";

/** Two buttons side by side; on a phone they stack and take the same full width. */
export const buttonRow = "mx-auto flex w-full max-w-sm flex-col items-stretch justify-center gap-3 sm:max-w-none sm:flex-row sm:items-center";

/** The button that matters most on a page: light, with the brand orange glowing under it. It books a demo, on WhatsApp. */
export const MainButton = ({ className, children = "Book a demo" }: { className?: string; children?: ReactNode }) => (
  <a
    href={demoLink}
    target="_blank"
    rel="noreferrer"
    className={cn(
      button,
      "group bg-[#f4f5fa] text-[#06070b] shadow-[0_0_0_1px_rgb(255_255_255/0.2),0_10px_40px_-10px_rgb(255_106_19/0.65)] hover:bg-glass hover:shadow-[0_0_0_1px_rgb(255_255_255/0.4),0_14px_50px_-8px_rgb(255_106_19/0.9)]",
      className,
    )}
  >
    {children}
    <span aria-hidden className="transition-transform duration-300 group-hover:translate-x-0.5">
      →
    </span>
  </a>
);

export const SecondButton = ({ href, className, children }: { href: string; className?: string; children: ReactNode }) => (
  <Link
    href={href}
    className={cn(button, "border border-glass/12 bg-glass/[0.04] text-night backdrop-blur hover:border-glass/25 hover:bg-glass/[0.08]", className)}
  >
    {children}
  </Link>
);

export const TextLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className="group mt-6 inline-flex items-center gap-1.5 font-semibold text-night">
    <span className="bg-[linear-gradient(currentColor,currentColor)] bg-[length:0%_1px] bg-bottom-left bg-no-repeat pb-0.5 transition-[background-size] duration-300 group-hover:bg-[length:100%_1px]">
      {children}
    </span>
    <span aria-hidden className="text-beam transition-transform duration-300 group-hover:translate-x-1">
      →
    </span>
  </Link>
);

/** The small label above a heading. */
export const Eyebrow = ({ children, className }: { children: ReactNode; className?: string }) => (
  <Reveal>
    <p
      className={cn(
        "inline-flex items-center gap-2 rounded-full border border-glass/10 bg-glass/[0.03] px-3.5 py-1.5 text-xs font-medium tracking-[0.12em] text-night/75 uppercase",
        className,
      )}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-beam shadow-[0_0_10px_2px_rgb(255_106_19/0.7)]" />
      {children}
    </p>
  </Reveal>
);

export const Heading = ({ children, className }: { children: ReactNode; className?: string }) => (
  <Reveal>
    <h2
      className={cn(
        "shine max-w-2xl pb-1 font-display text-[clamp(2.1rem,4.2vw,3.5rem)] leading-[1.05] text-balance",
        className,
      )}
    >
      {children}
    </h2>
  </Reveal>
);

/** The first words of every page but the home page. Centred pages also get the light from above the home page has. */
export function PageTop({
  title,
  text,
  eyebrow,
  crumb,
  center,
  children,
}: {
  title: string;
  text: string;
  eyebrow?: string;
  /** A link back to the page above this one, such as Features above a feature. */
  crumb?: { href: string; label: string };
  center?: boolean;
  children?: ReactNode;
}) {
  return (
    <section className="relative isolate overflow-hidden">
      <div aria-hidden className="glow absolute inset-0 -z-10 opacity-70" />
      <div aria-hidden className="grid-lines absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_80%_70%_at_50%_0%,#000,transparent)]" />
      {center && (
        <div
          aria-hidden
          className="absolute -top-64 left-1/2 -z-10 h-[34rem] w-[64rem] max-w-[180%] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(255_106_19/0.16),transparent)]"
        />
      )}
      <div className={cn(wide, "pt-12 pb-12 sm:pt-20 sm:pb-16", center && "text-center")}>
        {crumb && (
          <Reveal>
            <Link
              href={crumb.href}
              className="group mb-6 inline-flex items-center gap-2 text-[14px] font-medium text-night/60 transition-colors hover:text-night"
            >
              <span aria-hidden className="transition-transform duration-300 group-hover:-translate-x-1">
                ←
              </span>
              {crumb.label}
            </Link>
          </Reveal>
        )}
        {eyebrow && (
          <div className={cn(crumb && "block")}>
            <Eyebrow>{eyebrow}</Eyebrow>
          </div>
        )}
        <Reveal>
          <h1
            className={cn(
              "shine max-w-4xl pb-1 font-display text-[clamp(2.4rem,5.6vw,4.6rem)] leading-[1.02] text-balance",
              eyebrow && "mt-6",
              center && "mx-auto",
            )}
          >
            {title}
          </h1>
        </Reveal>
        <Reveal delay={0.1}>
          <p className={cn("mt-6 max-w-xl text-lg leading-relaxed text-night/70 sm:text-xl", center && "mx-auto")}>{text}</p>
        </Reveal>
        {children && <Reveal delay={0.2}>{children}</Reveal>}
      </div>
    </section>
  );
}

/** The two buttons under the words at the top of a page. */
export const TopButtons = ({ second }: { second?: { href: string; label: string } }) => (
  <div className={cn(buttonRow, "mt-9")}>
    <MainButton className="w-full sm:w-auto" />
    {second && (
      <SecondButton href={second.href} className="w-full sm:w-auto">
        {second.label}
      </SecondButton>
    )}
  </div>
);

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

/**
 * A screenshot in a browser window, with the page's name in its title bar. It is cut to a height that suits the screen
 * and fades into the page at the bottom, so it never ends on a hard edge.
 */
export const Stage = ({ shot, label, priority }: { shot: string; label: string; priority?: boolean }) => (
  <div className="relative isolate mx-auto max-w-6xl">
    {/* The orange light behind the window. */}
    <div
      aria-hidden
      className="absolute -inset-x-6 -top-12 bottom-1/3 -z-10 rounded-full bg-[radial-gradient(closest-side,rgb(255_106_19/0.25),transparent)] blur-2xl sm:-inset-x-16"
    />
    <div className="rounded-[1.1rem] border border-glass/12 bg-glass/[0.04] p-1.5 shadow-[0_50px_120px_-40px_rgb(0_0_0/0.95)] [mask-image:linear-gradient(to_bottom,#000_62%,transparent)] sm:rounded-[1.4rem] sm:p-2">
      <div className="overflow-hidden rounded-[0.8rem] bg-white sm:rounded-[1rem]">
        <div className="flex items-center gap-3 border-b border-[#e4e6ec] bg-[#f7f8fa] px-4 py-2.5 text-[13px] text-[#5b6178]">
          <span aria-hidden className="flex w-12 gap-1.5">
            <span className="size-2.5 rounded-full bg-[#ff5f57]" />
            <span className="size-2.5 rounded-full bg-[#febc2e]" />
            <span className="size-2.5 rounded-full bg-[#28c840]" />
          </span>
          <span className="mx-auto truncate font-medium">Stoklix · {label}</span>
          <span aria-hidden className="w-12" />
        </div>
        <div className="max-h-[32rem] overflow-hidden sm:max-h-[46rem]">
          <Screenshot shot={shot} label={label} priority={priority} />
        </div>
      </div>
    </div>
  </div>
);

export function CallToAction() {
  return (
    <section className={cn(wide, "pb-24 sm:pb-32")}>
      <ScrollIn from="grow">
        <div className="relative isolate overflow-hidden rounded-[2rem] border border-glass/10 bg-[#0b0d15] px-6 py-20 text-center sm:px-14 sm:py-28">
          <div aria-hidden className="grid-lines absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_60%_70%_at_50%_100%,#000,transparent)]" />
          <div
            aria-hidden
            className="absolute -bottom-40 left-1/2 -z-10 h-80 w-[48rem] max-w-[140%] -translate-x-1/2 rounded-full bg-beam/40 blur-[110px]"
          />
          <h2 className="shine mx-auto max-w-3xl pb-1 font-display text-[clamp(2.3rem,5vw,4.2rem)] leading-[1.02]">
            Stop counting stock in Excel
          </h2>
          <p className="mx-auto mt-5 max-w-md text-lg text-night/65">
            Book 15 minutes with us. We show you Stoklix with your own stores in mind, then set it up with you.
          </p>
          <div className={cn(buttonRow, "mt-10")}>
            <MainButton className="w-full sm:w-auto" />
            <SecondButton href="/pricing" className="w-full sm:w-auto">
              See pricing
            </SecondButton>
          </div>
        </div>
      </ScrollIn>
    </section>
  );
}
