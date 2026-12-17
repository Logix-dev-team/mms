import type { Metadata } from "next";
import Link from "next/link";
import { PageTop } from "@/components/site/parts";
import { contact } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact",
  description: "Talk to the people who make Stoklix, at Logix Contact in Dubai.",
};

const ways = [
  {
    title: "Send a WhatsApp message",
    text: "Good for a quick question. Tell us where you sell and roughly how many SKUs you have.",
    href: contact.whatsapp,
    link: "Open WhatsApp",
  },
  {
    title: "Write to us",
    text: "Use the form on the Logix Contact website. Mention Stoklix so that it reaches the right person.",
    href: contact.form,
    link: "Open the contact form",
  },
];

export default function ContactPage() {
  return (
    <main>
      <PageTop
        title="Talk to the people who make it"
        text="Stoklix is made by Logix Contact, a software company in Dubai. Ask about the product, or ask for something it can't do yet."
      />
      <section className="mx-auto grid max-w-7xl gap-x-16 gap-y-12 px-5 pb-20 sm:grid-cols-2 sm:px-8 sm:pb-28">
        {ways.map(({ title, text, href, link }) => (
          <div key={href} className="max-w-md">
            <h2 className="text-2xl font-semibold">{title}</h2>
            <p className="mt-2 text-night/75">{text}</p>
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="mt-5 inline-flex h-12 items-center rounded-lg bg-night px-6 font-semibold text-white hover:bg-night/85"
            >
              {link}
            </a>
          </div>
        ))}
        <p className="border-t border-night/15 pt-8 text-night/75 sm:col-span-2">
          Already have an account?{" "}
          <a href="/portal/login" className="font-semibold text-night underline underline-offset-4">
            Sign in
          </a>
          . Looking for a quick answer? Try the{" "}
          <Link href="/questions" className="font-semibold text-night underline underline-offset-4">
            questions page
          </Link>
          .
        </p>
      </section>
    </main>
  );
}
