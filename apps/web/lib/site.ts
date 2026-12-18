/** Where the website is, for search engines and shared links. */
export const siteUrl = process.env.SITE_URL ?? "http://localhost:3000";

export const contact = {
  form: "https://logixcontact.com/contact-us",
  whatsapp: "https://wa.me/971523094645",
};

/** Nobody signs up on their own: every button leads to a demo, booked on WhatsApp. */
export const demoLink = `${contact.whatsapp}?text=${encodeURIComponent("Hi, I'd like to book a demo of Stoklix.")}`;

export type Feature = {
  slug: string;
  label: string;
  /** In lists of features. */
  summary: string;
  title: string;
  intro: string;
  /** Its picture in public/product. */
  shot?: string;
  points: { title: string; text: string }[];
  /** Planned, not in the portal yet. The website says so wherever it shows the feature. */
  soon?: boolean;
};

/** Each one has a page at /features/[slug]. */
export const features: Feature[] = [
  {
    slug: "orders",
    label: "Orders",
    summary: "Orders from every marketplace in one list, from pending to delivered, with stock that follows along.",
    title: "One order list for every marketplace",
    intro: "Add an order once. Stoklix takes the items out of stock, records the sale and follows it to the customer's door.",
    shot: "orders",
    points: [
      {
        title: "See where orders are stuck",
        text: "See how many orders were placed, shipped and delivered in the period you pick, and how many were cancelled.",
      },
      {
        title: "Find any order fast",
        text: "Search the list, or filter it by marketplace and status. Each order keeps its customer, address and reference.",
      },
      {
        title: "Two people can't sell the last one",
        text: "Stock can't go below zero, even when several orders come in at the same moment.",
      },
    ],
  },
  {
    slug: "inventory",
    label: "Inventory",
    summary: "A row per SKU with its stock in each place, low stock warnings, and transfers you can follow.",
    title: "Every SKU, in every place, on one row",
    intro: "Use the same SKU on Amazon, on Noon and in your warehouse, and Stoklix adds it up for you.",
    shot: "inventory",
    points: [
      {
        title: "Know before you run out",
        text: "Set a low stock level for each SKU. The portal warns you when the total reaches it.",
      },
      {
        title: "Follow stock between places",
        text: "Units you send leave the first place at once, and count as in transit until someone marks them as received.",
      },
      {
        title: "A reason for every change",
        text: "Sold, received, moved or corrected: the stock history keeps the reason and the date.",
      },
      {
        title: "Sizes and colours that make sense",
        text: "Give a product up to three options. Each colour can have its own picture, shared by all its sizes.",
      },
    ],
  },
  {
    slug: "sales",
    label: "Sales and profit",
    summary: "Revenue, gross profit and margin for each marketplace, against the period before.",
    title: "See which marketplace makes you money",
    intro: "Revenue alone can mislead. Stoklix sets it beside your unit costs, for each marketplace and each period.",
    shot: "sales",
    points: [
      {
        title: "Last month stays as it was",
        text: "A sale keeps the price and cost of its day. Change a price tomorrow and your history doesn't move.",
      },
      {
        title: "Currencies stay apart",
        text: "Sell in dirhams and riyals, and each gets its own totals. Nothing is converted behind your back.",
      },
      {
        title: "Gaps are pointed out",
        text: "Sales without a unit cost are left out of profit, and the page says how much revenue that is.",
      },
    ],
  },
  {
    slug: "advertising",
    label: "Advertising",
    summary: "Spend, sales, ROAS and ACOS per campaign, next to the monthly budget.",
    title: "Know which campaigns earn their budget",
    intro: "Enter each day's results, and compare campaigns from different marketplaces by the same measures.",
    shot: "ads",
    points: [
      {
        title: "Budgets by month",
        text: "Set a budget from the month it starts. Earlier months keep theirs, so you can look back fairly.",
      },
      {
        title: "Your own target",
        text: "Choose the ROAS that counts as good for your business, and see which campaigns reach it.",
      },
      {
        title: "Pause without losing the past",
        text: "A campaign you stop keeps its results, so it still counts in the periods when it ran.",
      },
    ],
  },
  {
    slug: "reports",
    label: "Reports",
    summary: "Growth month by month, the products behind it, and CSV files for your accountant.",
    title: "Growth you can explain",
    intro: "See twelve months of revenue, the products that moved it most, and the ones slowing down.",
    shot: "reports",
    points: [
      {
        title: "Pick the period",
        text: "Every figure is set against the same number of days before it, so you can tell growth from a good week.",
      },
      {
        title: "Pick the marketplaces",
        text: "Look at one, a few or all of them. The files you download follow the same choice.",
      },
    ],
  },
  {
    slug: "team",
    label: "Team and roles",
    summary: "A role for everyone, so that staff can pack orders without seeing your margins.",
    title: "Let staff pack orders without seeing your margins",
    intro: "Give everyone a role. What a role can't see isn't sent to their screen at all.",
    points: [
      {
        title: "Invite with a link",
        text: "Each link works once, for one email address, for seven days. They choose their own password.",
      },
      {
        title: "Make your own roles",
        text: "Start with the five that are ready, or build one from twelve permissions. Changes apply straight away.",
      },
      {
        title: "Nobody can promote themselves",
        text: "People can't change their own role, or give someone more than they have.",
      },
      {
        title: "A workspace for each business",
        text: "Each has its own logo, products, orders and team. Switch between them without signing out.",
      },
    ],
  },
  {
    slug: "dispatch",
    label: "Dispatch and tracking",
    summary: "Confirm, pack and ship each order, book your courier, and give customers a page to track it.",
    title: "From new order to the customer's door",
    intro:
      "Every order moves through the same steps, whichever store it came from. Book the courier from the order, add the tracking number once, and everyone can follow it.",
    soon: true,
    points: [
      {
        title: "One place to dispatch",
        text: "See what is waiting to be confirmed, packed and shipped across all your stores, and print packing lists.",
      },
      {
        title: "Your courier, connected for free",
        text: "Tell us which courier you use and we connect it at no charge. You keep paying the courier directly, at your own rates.",
      },
      {
        title: "A tracking page with your logo",
        text: "Customers follow their order on a page with your name on it, not the courier's.",
      },
      {
        title: "Cash on delivery, accounted for",
        text: "See which orders were paid at the door and which money the courier still owes you.",
      },
    ],
  },
  {
    slug: "whatsapp",
    label: "WhatsApp messages",
    summary: "Automatic WhatsApp updates for your customers at every step, and one inbox for your chats.",
    title: "Tell customers where their order is, before they ask",
    intro:
      "Stoklix sends a WhatsApp message from your own business number when an order comes in, ships and arrives. You choose the steps and write the words.",
    soon: true,
    points: [
      {
        title: "A message at every step",
        text: "Order received, shipped with a tracking link, out for delivery and delivered, each switched on or off by you, in English or Arabic.",
      },
      {
        title: "Cash orders confirmed first",
        text: "Customers paying on delivery tap Confirm before you ship, so you don't pay a courier for an order nobody wants.",
      },
      {
        title: "One inbox for your chats",
        text: "WhatsApp, Instagram and Facebook messages in one place. Turn a chat into an order and its items leave stock.",
      },
      {
        title: "For your own stores",
        text: "For orders from your website, Shopify and WordPress. Amazon and Noon don't let sellers message their buyers outside their own systems.",
      },
    ],
  },
  {
    slug: "assistant",
    label: "AI assistant",
    summary: "Ask about your business in plain words, and get told what to restock and what is losing money.",
    title: "An assistant that knows your whole business",
    intro:
      "It reads the same stock, orders and profit you see, and answers in plain words. It suggests; you decide.",
    soon: true,
    points: [
      {
        title: "Ask anything",
        text: "Which products lost money last month? What sold best on Noon this week? Answers in seconds, not spreadsheets.",
      },
      {
        title: "A morning briefing",
        text: "Yesterday's orders and profit, what is running low and which orders are late, in the portal or on WhatsApp.",
      },
      {
        title: "Restock before you run out",
        text: "It works out how fast each product sells in each place, and tells you what to reorder or move.",
      },
      {
        title: "Replies and listings, drafted",
        text: "Drafts answers to customer chats from your real stock and order status, and product titles for each marketplace.",
      },
      {
        title: "Only what your role allows",
        text: "Someone who can't see margins can't get them from the assistant either.",
      },
    ],
  },
];
