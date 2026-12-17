import type { ReactNode } from "react";
import { PageTop, wide } from "./parts";

/** A page of plain text in titled parts. */
export const Legal = ({
  title,
  text,
  parts,
}: {
  title: string;
  text: string;
  parts: { title: string; body: ReactNode }[];
}) => (
  <main>
    <PageTop title={title} text={text} />
    <div className={wide}>
      <div className="divide-y divide-night/15 border-t border-night/15 pb-20 sm:pb-28">
        {parts.map((part) => (
          <section key={part.title} className="grid gap-x-16 gap-y-3 py-9 lg:grid-cols-[1fr_2fr]">
            <h2 className="text-xl font-semibold">{part.title}</h2>
            <div className="max-w-2xl space-y-3 text-night/80 [&_a]:font-semibold [&_a]:text-link [&_a]:underline [&_a]:underline-offset-4">
              {part.body}
            </div>
          </section>
        ))}
        <p className="pt-9 text-[15px] text-night/75">Last changed on 17 December 2026.</p>
      </div>
    </div>
  </main>
);
