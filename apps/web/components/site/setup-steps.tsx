const steps = [
  {
    title: "Create your workspace",
    text: "Add your business name and logo. Your team sees your brand at the top, not ours.",
  },
  {
    title: "Add where you sell",
    text: "Set up each marketplace and warehouse, then your products with their sizes, colours, prices and opening stock.",
  },
  {
    title: "Invite your team",
    text: "Send each person a link with the right role. They choose a password and start working.",
  },
];

export const SetupSteps = () => (
  <ol className="mt-10 grid gap-x-14 gap-y-9 md:grid-cols-3">
    {steps.map(({ title, text }, i) => (
      <li key={title}>
        <h3 className="text-xl font-semibold">
          <span className="text-night/50">{i + 1}.</span> {title}
        </h3>
        <p className="mt-2 max-w-md text-night/75">{text}</p>
      </li>
    ))}
  </ol>
);
