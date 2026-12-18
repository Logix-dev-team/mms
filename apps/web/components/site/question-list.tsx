"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import type { Question } from "@/lib/questions";
import { cn } from "@/lib/utils";

/** Questions that open smoothly, one or more at a time. */
export function QuestionList({ questions }: { questions: Question[] }) {
  const [open, setOpen] = useState<string[]>([]);
  const list = useId();
  return (
    <div className="divide-y divide-night/15">
      {questions.map(({ ask, answer }, i) => {
        const on = open.includes(ask);
        const id = `${list}-${i}`;
        return (
          <div key={ask} className="py-5 first:pt-0">
            <h3>
              <button
                type="button"
                aria-expanded={on}
                aria-controls={id}
                onClick={() => setOpen((list) => (on ? list.filter((q) => q !== ask) : [...list, ask]))}
                className="flex w-full items-start justify-between gap-4 text-left text-lg font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
              >
                {ask}
                <ChevronDown
                  aria-hidden
                  className={cn(
                    "mt-1 size-5 shrink-0 text-night/50 transition-transform duration-300 motion-reduce:transition-none",
                    on && "rotate-180",
                  )}
                />
              </button>
            </h3>
            {/* Opens to its own height, whatever that is. */}
            <div
              id={id}
              className={cn(
                "grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none",
                on ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
              )}
              inert={!on}
            >
              <div className="overflow-hidden">
                <p className="max-w-xl pt-3 text-night/75">{answer}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
