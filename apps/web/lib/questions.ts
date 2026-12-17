export type Question = { ask: string; answer: string };

/** Everything on the questions page. */
export const questionGroups: { title: string; questions: Question[] }[] = [
  {
    title: "Getting started",
    questions: [
      {
        ask: "What does it cost?",
        answer:
          "Plans start at AED 99 a month and go by how many orders and people you have. You can create an account without a card.",
      },
      {
        ask: "Does it connect to my Amazon, Noon or Shopify account?",
        answer:
          "Not yet. You add orders and stock changes yourself, and the portal keeps the stock, revenue and profit right from there.",
      },
      {
        ask: "Can I use it on my phone?",
        answer: "Yes. It runs in the browser on a phone, tablet or computer, with nothing to install.",
      },
      {
        ask: "I run more than one business. Do I need two accounts?",
        answer:
          "No. Open a workspace for each one and switch between them. Each has its own products, orders, logo and team.",
      },
    ],
  },
  {
    title: "Stock and money",
    questions: [
      {
        ask: "What if I sell in more than one currency?",
        answer:
          "Every price keeps its own currency. Totals are kept apart for each one and never converted, so an exchange rate can't distort them.",
      },
      {
        ask: "Does profit include marketplace fees?",
        answer:
          "No. Gross profit is the selling price minus your unit cost. Ad spend, marketplace fees and shipping aren't taken off.",
      },
      {
        ask: "What happens to stock when an order is cancelled or returned?",
        answer:
          "Cancelling puts the items back. For a return, you say whether they can be sold again, and only then do they go back into stock.",
      },
    ],
  },
  {
    title: "Your data",
    questions: [
      {
        ask: "Who can see my figures?",
        answer:
          "The people you invite to your workspace, and only as much as their role allows. Other businesses using the portal can't see anything of yours.",
      },
      {
        ask: "Can I take my data out?",
        answer: "Yes. Sales, orders, inventory and advertising can each be downloaded as a CSV file that opens in Excel.",
      },
      {
        ask: "What if someone leaves the team?",
        answer: "Remove them from the workspace in Settings. What they entered stays, and they can no longer open it.",
      },
    ],
  },
];

/** The ones people ask before they sign up, for the home page. */
export const firstQuestions = [
  "Does it connect to my Amazon, Noon or Shopify account?",
  "Does profit include marketplace fees?",
  "Who can see my figures?",
  "Can I take my data out?",
].map((ask) => questionGroups.flatMap((g) => g.questions).find((q) => q.ask === ask)!);
