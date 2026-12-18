import Link from "next/link";
import { Logo } from "@/components/logo";

export default function NotFound() {
  return (
    <main className="flex min-h-svh flex-col items-start justify-center gap-6 px-5 text-[17px] text-night sm:items-center sm:text-center">
      <Logo className="h-9" />
      <h1 className="font-display text-4xl sm:text-5xl">This page doesn&apos;t exist</h1>
      <p className="text-night/75">The link may be wrong, or the page may have moved.</p>
      <Link href="/" className="inline-flex h-12 items-center rounded-full bg-leaf px-6 font-semibold text-night hover:bg-[#95e284]">
        Go to the home page
      </Link>
    </main>
  );
}
