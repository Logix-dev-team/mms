"use client";

import { CalendarDays, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { periods } from "@/lib/period";
import { useAddress } from "@/lib/use-address";

/** Sets ?days= on the current page. `dates` comes from the server, so both renders agree on today. */
export function PeriodPicker({ days, dates }: { days: number; dates: string }) {
  const { set } = useAddress();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="h-10 justify-start gap-2.5 px-3">
          <CalendarDays aria-hidden />
          <span>Last {days} days</span>
          <span className="font-normal text-muted-foreground">{dates}</span>
          <ChevronDown className="text-muted-foreground" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup
          value={String(days)}
          onValueChange={(value) => set("days", value === "30" ? "" : value)}
        >
          {periods.map((n) => (
            <DropdownMenuRadioItem key={n} value={String(n)}>
              Last {n} days
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
