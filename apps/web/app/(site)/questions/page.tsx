import { MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FaqBrowser } from "@/components/site/faq-browser";
import { ScrollIn } from "@/components/site/motion";
import { CallToAction, PageTop, wide } from "@/components/site/parts";
import { contact } from "@/lib/site";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "FAQs",
  description: "Whether Stoklix connects to Amazon and Noon, how it handles currencies, who can see your figures, and more.",
};

export default function QuestionsPage() {
  return (
    <main>
      <PageTop
        center
        eyebrow="FAQs"
        title="Frequently asked questions"
        text="Search for a word, or pick a topic. If your question isn't here, ask us on WhatsApp."
      />
      <section className={cn(wide, "pb-20 sm:pb-28")}>
        <FaqBrowser />
      </section>

      <section className={cn(wide, "pb-24 sm:pb-32")}>
        <ScrollIn from="grow">
          <div className="flex flex-col items-start gap-6 rounded-[1.6rem] border border-glass/[0.08] bg-[linear-gradient(135deg,#13241a,#0b0d15_60%)] p-6 sm:flex-row sm:items-center sm:p-10">
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[#25d366]/15 text-[#25d366]">
              <MessageCircle aria-hidden className="size-7" />
            </span>
            <div className="flex-1">
              <h2 className="font-display text-2xl sm:text-3xl">Still have a question?</h2>
              <p className="mt-2 max-w-xl text-night/65">
                Send it on WhatsApp and the people who make Stoklix answer. Or see the other ways on the{" "}
                <Link href="/contact" className="font-semibold text-night underline underline-offset-4">
                  contact page
                </Link>
                .
              </p>
            </div>
            <a
              href={contact.whatsapp}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-[#25d366] px-6 font-semibold text-[#06070b] transition hover:bg-[#3ee07a] sm:w-auto"
            >
              Ask on WhatsApp
            </a>
          </div>
        </ScrollIn>
      </section>
      <CallToAction />
    </main>
  );
}
