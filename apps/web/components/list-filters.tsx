"use client";

import { RotateCcw, Search } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { useAddress } from "@/lib/use-address";
import { cn } from "@/lib/utils";
import { Dropdown } from "./shared";

export type Filter = {
  key: string;
  label: string;
  choices: { value: string; label: string; icon?: ReactNode }[];
  /** What no choice is called, when that isn't "All". */
  all?: string;
};

/** The search box and dropdowns above a list. Each choice is kept in the address. */
export function ListFilters({
  searchLabel,
  placeholder,
  filters: given,
  className,
}: {
  searchLabel: string;
  placeholder: string;
  /** Ones without choices are left out. */
  filters: Filter[];
  className?: string;
}) {
  const { params, set, clear } = useAddress();

  const filters = given.filter((f) => f.choices.length);
  const filtered = params.has("q") || filters.some((f) => params.has(f.key));

  return (
    <Card className={cn("flex-row flex-wrap items-center gap-3 p-4", className)}>
      <form
        role="search"
        className="min-w-56 flex-1"
        onSubmit={(e) => {
          e.preventDefault();
          set("q", String(new FormData(e.currentTarget).get("q")).trim());
        }}
      >
        <InputGroup>
          <InputGroupAddon>
            <Search aria-hidden />
          </InputGroupAddon>
          <InputGroupInput
            // Remounts when the search changes elsewhere, such as through "Clear filters".
            key={params.get("q")}
            name="q"
            type="search"
            aria-label={searchLabel}
            placeholder={placeholder}
            defaultValue={params.get("q") ?? ""}
          />
        </InputGroup>
      </form>
      {filters.map(({ key, label, choices, all = "All" }) => (
        <Dropdown
          key={key}
          prefix={`${label}:`}
          aria-label={`Filter by ${label.toLowerCase()}`}
          className="w-auto max-sm:flex-1"
          // Radix doesn't allow an empty value. The colon keeps it apart from a real color or size.
          choices={[{ value: ":all", label: all }, ...choices]}
          value={params.get(key) || ":all"}
          onValueChange={(value) => set(key, value === ":all" ? "" : value)}
        />
      ))}
      {filtered && (
        <Button variant="link" className="px-2" onClick={() => clear(["q", ...filters.map((f) => f.key)])}>
          <RotateCcw aria-hidden /> Clear filters
        </Button>
      )}
    </Card>
  );
}
