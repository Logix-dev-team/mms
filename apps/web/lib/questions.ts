export type Question = { ask: string; answer: string };

/** Everything on the questions page. */
export const questionGroups: { title: string; questions: Question[] }[] = [
  {
    title: "Getting started",
    questions: [
      {
        ask: "What does it cost?",
        answer:
          "Plans start at AED 99 a month and go by how many orders and people you have. Start with a free 15-minute demo, no card needed.",
      },
      {
        ask: "Does it connect to my Amazon, Noon or Shopify account?",
        answer:
          "Yes, under Settings, Integrations. Orders from Amazon, Shopify, WordPress with WooCommerce and your own website come in every ten minutes and leave stock. From Shopify, WordPress and your website you can also bring in your products with their prices and stock. From Noon, Stoklix reads prices and stock for the SKUs you give it, and you add Noon orders yourself. Stoklix only reads: it never changes anything in your stores.",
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
        ask: "Will it stop me overselling?",
        answer:
          "It can't change the stock in your stores, so it can't stop a store from taking an order. What it does is count every order as it comes in and mark a place as low once it reaches the level you set, 5 units unless you change it, so you can restock or move units before you run out.",
      },
      {
        ask: "What happens to stock when an order is cancelled or returned?",
        answer:
          "Cancelling puts the items back. For a return, you say whether they can be sold again, and only then do they go back into stock.",
      },
    ],
  },
  {
    title: "WhatsApp, couriers and AI",
    questions: [
      {
        ask: "Can Stoklix send my customers WhatsApp messages?",
        answer:
          "Soon. Stoklix will send order updates from your own WhatsApp Business number: order received, confirm a cash order, shipped with a tracking link, and delivered. You pick the steps and write the words.",
      },
      {
        ask: "Can I message my Amazon and Noon buyers on WhatsApp?",
        answer:
          "No. Amazon and Noon don't share buyers' phone numbers and don't allow sellers to contact buyers outside their own systems. WhatsApp messages are for orders from your website, Shopify, WordPress and your chats.",
      },
      {
        ask: "What do WhatsApp messages cost?",
        answer:
          "You pay per message sent, based on Meta's price for WhatsApp, which depends on the country and the kind of message. Order updates cost less than promotional messages.",
      },
      {
        ask: "Do you charge to connect my courier?",
        answer:
          "No. Tell us which courier you use and we connect it for free. You keep your account with the courier and pay them directly.",
      },
      {
        ask: "Is the AI assistant free?",
        answer:
          "Each workspace gets a free allowance every month. If you use more than that, you pay for the extra use. The assistant only suggests: it doesn't change anything until you say so.",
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
  "Will it stop me overselling?",
  "Can Stoklix send my customers WhatsApp messages?",
  "Does profit include marketplace fees?",
  "Who can see my figures?",
  "Can I take my data out?",
].map((ask) => questionGroups.flatMap((g) => g.questions).find((q) => q.ask === ask)!);
