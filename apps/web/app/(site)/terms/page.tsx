import type { Metadata } from "next";
import Link from "next/link";
import { Legal } from "@/components/site/legal";

export const metadata: Metadata = {
  title: "Terms",
  description: "The terms for using Stoklix: your account, your data, what it costs and what we ask of you.",
};

const parts = [
  {
    title: "Your account",
    body: (
      <>
        <p>Use your real name and an email address you can open. Keep your password to yourself.</p>
        <p>You decide who joins your workspace and what their role allows, so you answer for what they do in it.</p>
      </>
    ),
  },
  {
    title: "Your data",
    body: (
      <>
        <p>What you put in stays yours. You let us store and show it, so that the service can work.</p>
        <p>
          Only add customers&apos; details that you are allowed to keep. The <Link href="/privacy">privacy page</Link>{" "}
          says how we handle them.
        </p>
      </>
    ),
  },
  {
    title: "What we ask of you",
    body: (
      <p>
        Don&apos;t use Stoklix for anything illegal, try to get into other people&apos;s workspaces, or do things that
        make it slow or unsafe for others. We can close an account that does.
      </p>
    ),
  },
  {
    title: "What it costs",
    body: (
      <p>
        The <Link href="/pricing">pricing page</Link> lists the plans. Creating an account doesn&apos;t sign you up to
        pay. A plan starts only when you have agreed to it with us.
      </p>
    ),
  },
  {
    title: "The figures",
    body: (
      <p>
        Stoklix works with what you enter. Its profit leaves out ad spend, marketplace fees and shipping. Check the
        figures before you use them for tax, accounts or a big decision.
      </p>
    ),
  },
  {
    title: "Other companies",
    body: (
      <p>
        Stoklix isn&apos;t connected with or approved by Amazon, Noon or Shopify. Their names and logos belong to them.
        Their own rules still apply to what you sell there.
      </p>
    ),
  },
  {
    title: "Questions",
    body: (
      <p>
        Stoklix is run by Logix Contact in Dubai. <Link href="/contact">Contact us</Link> about anything on this page.
      </p>
    ),
  },
];

export default function TermsPage() {
  return <Legal title="Terms of use" text="What you can expect from us, and what we ask of you." parts={parts} />;
}
