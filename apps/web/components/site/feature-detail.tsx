import { Check } from "lucide-react";
import { permissionGroups } from "@/lib/permissions";
import type { Permission } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Heading, wide } from "./parts";
import { RolePreview } from "./role-preview";
import { StockTable } from "./stock-table";

/** The part of a feature's page that only that feature has. */
export function FeatureDetail({ slug }: { slug: string }) {
  switch (slug) {
    case "orders":
      return (
        <Split title="What each step does to your stock">
          <Table
            head={["Order is", "Stock", "Revenue"]}
            rows={[
              ["Pending", "Goes down", "Counted"],
              ["Shipped", "No change", "No change"],
              ["Delivered", "No change", "No change"],
              ["Cancelled", "Goes back up", "Taken out"],
              ["Returned", "Goes back up, if you say it can be sold again", "Shown before returns"],
            ]}
          />
        </Split>
      );
    case "inventory":
      return (
        <section className="border-y border-night/10 bg-mist">
          <div className={cn(wide, "py-20 sm:py-28")}>
            <Heading>Five products, four places, one page</Heading>
            <p className="mt-5 mb-10 max-w-xl text-lg text-night/75">
              Yellow is low and red is out. The bottle has sold out on the website, while the warehouse still has 463.
            </p>
            <StockTable />
          </div>
        </section>
      );
    case "sales":
      return (
        <Split title="How profit is worked out" text="Gross profit leaves out ad spend, marketplace fees and shipping.">
          <Table
            head={["Ten chef knives sold", "Amount"]}
            rows={[
              ["Revenue, at AED 189 each", "AED 1,890"],
              ["Unit cost, at AED 88 each", "AED 880"],
              ["Gross profit", "AED 1,010"],
              ["Margin", "53.4%"],
            ]}
          />
        </Split>
      );
    case "advertising":
      return (
        <Split title="Two measures, worked out for you" text="An example campaign that spent AED 500 and sold AED 2,000.">
          <Table
            head={["Measure", "What it tells you", "Example"]}
            rows={[
              ["ROAS", "Sales for each dirham of ads", "4x"],
              ["ACOS", "Share of those sales spent on ads", "25%"],
            ]}
          />
        </Split>
      );
    case "reports":
      return (
        <Split title="Four files to download" text="They are CSV files, which open in Excel and Google Sheets.">
          <Table
            head={["File", "What's in it"]}
            rows={[
              ["Sales", "Each sale, with its revenue and profit"],
              ["Orders", "Each order, with its customer and total"],
              ["Advertising", "Each campaign's results, day by day"],
              ["Inventory", "Every SKU's stock and value, as of now"],
            ]}
          />
        </Split>
      );
    case "team":
      return (
        <>
          <section className="border-y border-night/10 bg-mist">
            <div className={cn(wide, "grid items-center gap-x-20 gap-y-10 py-20 sm:py-28 lg:grid-cols-2")}>
              <div>
                <Heading>The same product, seen by three people</Heading>
                <p className="mt-5 max-w-md text-night/75">Pick a role to see what that person gets.</p>
              </div>
              <RolePreview />
            </div>
          </section>
          <RoleTable />
        </>
      );
  }
}

const Split = ({ title, text, children }: { title: string; text?: string; children: React.ReactNode }) => (
  <section className="border-y border-night/10 bg-mist">
    <div className={cn(wide, "grid gap-x-20 gap-y-8 py-20 sm:py-28 lg:grid-cols-[2fr_3fr]")}>
      <div>
        <Heading>{title}</Heading>
        {text && <p className="mt-5 max-w-md text-night/75">{text}</p>}
      </div>
      {children}
    </div>
  </section>
);

const Table = ({ head, rows }: { head: string[]; rows: string[][] }) => (
  <table className="w-full self-start text-left">
    <thead>
      <tr className="border-b border-night/40">
        {head.map((h) => (
          <th key={h} scope="col" className="py-3 pr-4 text-[15px] font-semibold">
            {h}
          </th>
        ))}
      </tr>
    </thead>
    <tbody>
      {rows.map(([first, ...rest]) => (
        <tr key={first} className="border-b border-night/15 align-top">
          <th scope="row" className="py-3.5 pr-4 font-semibold">
            {first}
          </th>
          {rest.map((cell, i) => (
            <td key={i} className="py-3.5 pr-4 text-night/75 tabular-nums">
              {cell}
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  </table>
);

/** What a new workspace starts with, as in the API's permissions.ts. */
const notAllowed: { role: string; permissions: Permission[] }[] = [
  { role: "Owner", permissions: [] },
  { role: "Admin", permissions: [] },
  { role: "Manager", permissions: ["settings.manage", "members.manage"] },
  {
    role: "Staff",
    permissions: [
      "products.manage",
      "marketplaces.manage",
      "ads.view",
      "ads.manage",
      "sales.view",
      "reports.download",
      "settings.manage",
      "members.manage",
    ],
  },
  {
    role: "Viewer",
    permissions: [
      "products.manage",
      "stock.manage",
      "marketplaces.manage",
      "orders.manage",
      "ads.manage",
      "sales.view",
      "reports.download",
      "settings.manage",
      "members.manage",
    ],
  },
];

const RoleTable = () => (
  <section className={cn(wide, "pt-20 sm:pt-28")}>
    <Heading>Five roles to start with</Heading>
    <p className="mt-5 max-w-lg text-night/75">You can change all of them except Owner, and add more.</p>
    <div className="relative -mx-5 mt-8 overflow-x-auto px-5 sm:mx-0 sm:px-0" tabIndex={0} role="region" aria-label="What each role can do">
      <table className="w-full min-w-160 text-left">
        <thead>
          <tr className="border-b border-night/40 text-[15px]">
            <th scope="col" className="py-3 font-semibold">
              Can they
            </th>
            {notAllowed.map(({ role }) => (
              <th key={role} scope="col" className="w-22 py-3 text-center font-semibold">
                {role}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {permissionGroups
            .flatMap((g) => g.items)
            .map(({ key, label }) => (
              <tr key={key} className="border-b border-night/15">
                <th scope="row" className="py-3 pr-4 font-normal">
                  {label}
                </th>
                {notAllowed.map(({ role, permissions }) => (
                  <td key={role} className="text-center">
                    {permissions.includes(key) ? (
                      <span className="text-night/50">
                        <span aria-hidden>–</span>
                        <span className="sr-only">No</span>
                      </span>
                    ) : (
                      <>
                        <Check aria-hidden className="mx-auto size-5 text-link" strokeWidth={2.5} />
                        <span className="sr-only">Yes</span>
                      </>
                    )}
                  </td>
                ))}
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  </section>
);
