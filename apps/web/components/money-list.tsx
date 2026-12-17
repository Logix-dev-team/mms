import { money } from "@/lib/format";
import type { Currency, Money } from "@/lib/types";

/** One line per currency, or a zero in the usual currency when there is nothing to show. */
export function MoneyList({ values, currency, whole }: { values: Money[]; currency: Currency; whole?: boolean }) {
  return (values.length ? values : [{ currency, cents: 0 }]).map((v) => (
    <span key={v.currency} className="block">
      {money(v.cents, v.currency, whole)}
    </span>
  ));
}
