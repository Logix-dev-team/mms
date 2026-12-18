/** What Stoklix costs, in AED. Nothing in the portal charges for a plan or holds anyone to its limits yet. */
export const plans = [
  {
    name: "Starter",
    who: "For one person selling in a few places.",
    month: 99,
    year: 990,
    includes: {
      orders: "300",
      people: "2",
      places: "3",
      workspaces: "1",
      roles: "Five ready-made",
    },
  },
  {
    name: "Growth",
    who: "For a small team with its own warehouse.",
    month: 249,
    year: 2490,
    includes: {
      orders: "2,000",
      people: "8",
      places: "8",
      workspaces: "1",
      roles: "Make your own",
    },
  },
  {
    name: "Business",
    who: "For several brands or a bigger team.",
    month: 599,
    year: 5990,
    includes: {
      orders: "10,000",
      people: "25",
      places: "No limit",
      workspaces: "3",
      roles: "Make your own",
    },
  },
];

export const limits = [
  { key: "orders", label: "Orders a month" },
  { key: "people", label: "Team members" },
  { key: "places", label: "Marketplaces and warehouses" },
  { key: "workspaces", label: "Workspaces" },
  { key: "roles", label: "Roles" },
] as const;

/** What is charged by use, on top of a plan, once these features are ready. */
export const usage = [
  {
    title: "Courier connections",
    price: "Free",
    text: "We connect the courier you use at no charge. You pay the courier directly, at your own rates.",
  },
  {
    title: "WhatsApp messages",
    price: "Per message",
    text: "Charged by the message, based on Meta's price for WhatsApp. You only pay for what you send.",
  },
  {
    title: "AI assistant",
    price: "Free to start",
    text: "A free allowance every month. Use more and you pay for what you use.",
  },
];

export const inEveryPlan = [
  "Orders",
  "Inventory and transfers",
  "Sales and profit",
  "Advertising",
  "Reports as CSV",
  "Your own logo",
];
