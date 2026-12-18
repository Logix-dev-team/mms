import { ArrowUpRight, Building2, Check, Mail, MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import { ScrollIn, Spotlight } from "@/components/site/motion";
import { Eyebrow, Heading, PageTop, TextLink, wide } from "@/components/site/parts";
import { QuestionList } from "@/components/site/question-list";
import { questionGroups } from "@/lib/questions";
import { contact } from "@/lib/site";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Contact",
  description: "Talk to the people who make Stoklix, at Logix Contact in Dubai.",
};

/** The WhatsApp number, as people write it, from the link. */
const number = contact.whatsapp.replace(/\D/g, "").replace(/^(971)(\d{2})(\d{3})(\d{4})$/, "+$1 $2 $3 $4");

const tellUs = [
  "Where you sell: Amazon, Noon, Shopify, your website",
  "Roughly how many products and orders a month",
  "How many people would use it",
  "What you use today, such as a spreadsheet",
];

export default function ContactPage() {
  return (
    <main>
      <PageTop
        center
        eyebrow="Contact"
        title="Talk to the people who make it"
        text="Stoklix is made by Logix Contact, a software company in Dubai. Ask about the product, or ask for something it can't do yet."
      />

      <section className={cn(wide, "pb-20 sm:pb-28")}>
        <ScrollIn>
          <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
            <Spotlight className="flex flex-col rounded-[1.6rem] bg-[linear-gradient(160deg,#122319,#0b0d15_55%)] p-6 sm:p-9">
              <span className="grid size-14 place-items-center rounded-2xl bg-[#25d366]/15 text-[#25d366]">
                <MessageCircle aria-hidden className="size-7" />
              </span>
              <h2 className="mt-6 font-display text-3xl">Send a WhatsApp message</h2>
              <p className="mt-3 max-w-md text-night/65">
                Good for a quick question, or to book your free 15-minute demo. Tell us where you sell and roughly how
                many SKUs you have.
              </p>
              <p className="mt-6 font-display text-2xl tracking-wide tabular-nums">{number}</p>
              <a
                href={contact.whatsapp}
                target="_blank"
                rel="noreferrer"
                className="mt-8 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#25d366] px-6 font-semibold text-[#06070b] transition hover:bg-[#3ee07a] sm:w-fit"
              >
                Open WhatsApp <ArrowUpRight aria-hidden className="size-4.5" />
              </a>
            </Spotlight>
            <Spotlight className="flex flex-col rounded-[1.6rem] bg-gradient-to-b from-mist to-[#0a0c13] p-6 sm:p-9">
              <span className="grid size-14 place-items-center rounded-2xl border border-glass/10 bg-glass/[0.04] text-[#ff9a5c]">
                <Mail aria-hidden className="size-7" />
              </span>
              <h2 className="mt-6 font-display text-3xl">Write to us</h2>
              <p className="mt-3 max-w-md text-night/65">
                Use the form on the Logix Contact website. Mention Stoklix so that it reaches the right person.
              </p>
              <a
                href={contact.form}
                target="_blank"
                rel="noreferrer"
                className="mt-auto inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border border-glass/15 px-6 font-semibold transition hover:border-glass/35 hover:bg-glass/[0.04] max-lg:mt-8 sm:w-fit"
              >
                Open the contact form <ArrowUpRight aria-hidden className="size-4.5" />
              </a>
            </Spotlight>
          </div>
        </ScrollIn>

        <ScrollIn className="mt-4 lg:mt-5">
          <div className="grid gap-4 lg:grid-cols-[3fr_2fr] lg:gap-5">
            <div className="rounded-[1.6rem] border border-glass/[0.07] bg-glass/[0.02] p-6 sm:p-9">
              <h2 className="text-xl font-semibold">Make the first message count</h2>
              <p className="mt-2 text-night/60">With these, we can show you Stoklix with your own shop in mind.</p>
              <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                {tellUs.map((t) => (
                  <li key={t} className="flex gap-3 text-[15px]">
                    <Check aria-hidden className="mt-0.5 size-4.5 shrink-0 text-beam" strokeWidth={2.5} />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-[1.6rem] border border-glass/[0.07] bg-glass/[0.02] p-6 sm:p-9">
              <span className="grid size-11 place-items-center rounded-xl border border-glass/10 bg-glass/[0.04] text-night/70">
                <Building2 aria-hidden className="size-5" />
              </span>
              <h2 className="mt-5 text-xl font-semibold">Logix Contact</h2>
              <p className="mt-2 text-night/60">A software company in Dubai, and the team behind Stoklix.</p>
              <TextLink href="/about">About us</TextLink>
            </div>
          </div>
        </ScrollIn>
      </section>

      <section className={cn(wide, "grid gap-x-20 gap-y-8 pb-24 sm:pb-32 lg:grid-cols-[2fr_3fr]")}>
        <div>
          <Eyebrow>Before you write</Eyebrow>
          <Heading className="mt-5">Maybe it&apos;s answered here</Heading>
          <TextLink href="/questions">All FAQs</TextLink>
        </div>
        <QuestionList questions={questionGroups[0].questions} />
      </section>
    </main>
  );
}
