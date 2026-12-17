import type { Metadata } from "next";
import { CallToAction, Heading, PageTop } from "@/components/site/parts";
import { QuestionList } from "@/components/site/question-list";
import { questionGroups } from "@/lib/questions";

export const metadata: Metadata = {
  title: "Questions",
  description: "Whether Stoklix connects to Amazon and Noon, how it handles currencies, who can see your figures, and more.",
};

export default function QuestionsPage() {
  return (
    <main>
      <PageTop title="Questions people ask first" text="If yours isn't here, send it to us from the contact page." />
      <div className="mx-auto max-w-7xl divide-y divide-night/15 px-5 pb-12 sm:px-8">
        {questionGroups.map(({ title, questions }) => (
          <section key={title} className="grid gap-x-20 gap-y-6 py-12 lg:grid-cols-[2fr_3fr]">
            <Heading>{title}</Heading>
            <QuestionList questions={questions} />
          </section>
        ))}
      </div>
      <CallToAction />
    </main>
  );
}
