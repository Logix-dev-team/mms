"use client";

import { Search, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useDeferredValue, useState } from "react";
import { questionGroups } from "@/lib/questions";
import { cn } from "@/lib/utils";
import { QuestionList } from "./question-list";

const ease = [0.16, 1, 0.3, 1] as const;

/** Every question, with a search over the questions and answers, and topics to narrow them to. */
export function FaqBrowser() {
  const [topic, setTopic] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const words = useDeferredValue(typed).trim().toLowerCase();

  const groups = questionGroups
    .filter((g) => !topic || g.title === topic)
    .map((g) => ({
      ...g,
      questions: g.questions.filter((q) => !words || `${q.ask} ${q.answer}`.toLowerCase().includes(words)),
    }))
    .filter((g) => g.questions.length);
  const found = groups.reduce((n, g) => n + g.questions.length, 0);

  return (
    <div className="grid gap-x-14 gap-y-8 lg:grid-cols-[16rem_1fr]">
      {/* Topics: a column that stays in view on a computer, a row of chips on a phone. */}
      <nav aria-label="Topics" className="lg:sticky lg:top-28 lg:self-start">
        <p className="mb-3 text-[13px] font-semibold tracking-[0.12em] text-night/45 uppercase max-lg:hidden">Topics</p>
        <ul className="flex flex-wrap gap-2 lg:flex-col lg:gap-1">
          {[null, ...questionGroups.map((g) => g.title)].map((t) => {
            const on = topic === t;
            const count = t ? questionGroups.find((g) => g.title === t)!.questions.length : questionGroups.reduce((n, g) => n + g.questions.length, 0);
            return (
              <li key={t ?? "all"}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setTopic(t)}
                  className={cn(
                    "relative flex w-full items-center justify-between gap-3 rounded-full px-4 py-2 text-left text-[14px] font-semibold transition-colors lg:rounded-xl lg:py-2.5",
                    on ? "text-[#06070b]" : "border border-glass/10 text-night/65 hover:text-night lg:border-transparent lg:hover:bg-glass/[0.04]",
                  )}
                >
                  {on && <motion.span layoutId="faqTopic" className="absolute inset-0 rounded-full bg-[#f4f5fa] lg:rounded-xl" transition={{ duration: 0.35, ease }} />}
                  <span className="relative">{t ?? "All questions"}</span>
                  <span className={cn("relative text-[12px] tabular-nums", on ? "text-[#06070b]/60" : "text-night/40")}>{count}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="min-w-0">
        <label className="relative block">
          <span className="sr-only">Search the questions</span>
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-5 size-5 -translate-y-1/2 text-night/40" />
          <input
            type="search"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Search, such as “Noon”"
            className="h-14 w-full rounded-2xl border border-glass/10 bg-glass/[0.03] pr-12 pl-13 text-[16px] text-night placeholder:text-night/40 transition-colors outline-none focus:border-beam/50 focus:bg-glass/[0.05] [&::-webkit-search-cancel-button]:hidden"
          />
          {typed && (
            <button
              type="button"
              aria-label="Clear the search"
              onClick={() => setTyped("")}
              className="absolute top-1/2 right-3 grid size-8 -translate-y-1/2 place-items-center rounded-full text-night/50 hover:bg-glass/[0.06] hover:text-night"
            >
              <X aria-hidden className="size-4" />
            </button>
          )}
        </label>
        <p aria-live="polite" className="mt-3 text-[14px] text-night/45">
          {words ? `${found} ${found === 1 ? "question matches" : "questions match"}` : " "}
        </p>

        <AnimatePresence mode="popLayout" initial={false}>
          {groups.length ? (
            groups.map(({ title, questions }) => (
              <motion.section
                key={title}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
                transition={{ duration: 0.4, ease }}
                className="mt-6 rounded-[1.6rem] border border-glass/[0.07] bg-gradient-to-b from-mist to-[#0a0c13] p-6 sm:p-8"
              >
                <h2 className="mb-6 font-display text-2xl">{title}</h2>
                <QuestionList key={words} questions={questions} />
              </motion.section>
            ))
          ) : (
            <motion.p key="none" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-6 rounded-[1.6rem] border border-dashed border-glass/15 p-8 text-center text-night/65">
              No question has those words. Try another one, or ask us below.
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
