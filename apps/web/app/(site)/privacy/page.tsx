import type { Metadata } from "next";
import Link from "next/link";
import { Legal } from "@/components/site/legal";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What Stoklix keeps about you and your customers, who can see it, and how to have it removed.",
};

// Describes what the software does. Keep it true when that changes, such as when adding analytics or a payment service.
const parts = [
  {
    title: "What we keep about you",
    body: (
      <>
        <p>Your name, your email address and, if you add one, your picture.</p>
        <p>Your password is stored only in a scrambled form that can&apos;t be turned back into the password.</p>
        <p>Our server also notes technical details of each visit, such as the IP address, to keep the service running.</p>
      </>
    ),
  },
  {
    title: "What you put in",
    body: (
      <>
        <p>Your products, prices, costs, stock, orders, ad results and the people you invite.</p>
        <p>
          Orders can include your customers&apos; names and addresses. That information is yours to look after. We store
          it so that you can use it, and for nothing else.
        </p>
      </>
    ),
  },
  {
    title: "Who can see it",
    body: (
      <>
        <p>The people in your workspace, as far as their role allows. Other workspaces can&apos;t see any of it.</p>
        <p>The people at Logix Contact who run the service can reach it when that is needed to keep it working or to help you.</p>
        <p>We don&apos;t sell it, and we don&apos;t use it for advertising.</p>
      </>
    ),
  },
  {
    title: "Cookies",
    body: (
      <>
        <p>One keeps you signed in, for up to 30 days. One remembers whether you left the portal&apos;s menu open.</p>
        <p>There are no advertising or analytics cookies, which is why we don&apos;t ask you to accept any.</p>
      </>
    ),
  },
  {
    title: "Removing it",
    body: (
      <>
        <p>You can delete products, marketplaces and campaigns yourself, and download your data as CSV files first.</p>
        <p>
          To close your account or have a workspace deleted, <Link href="/contact">write to us</Link>.
        </p>
      </>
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

export default function PrivacyPage() {
  return (
    <Legal title="What we keep, and who can see it" text="Written to be read. It covers this website and the portal." parts={parts} />
  );
}
