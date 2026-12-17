import { ChevronDown } from "lucide-react";
import type { Question } from "@/lib/questions";

export const QuestionList = ({ questions }: { questions: Question[] }) => (
  <div className="divide-y divide-night/15">
    {questions.map(({ ask, answer }) => (
      <details key={ask} className="group py-5 first:pt-0">
        <summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-lg font-semibold [&::-webkit-details-marker]:hidden">
          {ask}
          <ChevronDown
            aria-hidden
            className="mt-1 size-5 shrink-0 text-night/50 transition-transform group-open:rotate-180 motion-reduce:transition-none"
          />
        </summary>
        <p className="mt-3 max-w-xl text-night/75">{answer}</p>
      </details>
    ))}
  </div>
);
