"use client";

import { CalendarDays, ChevronDown } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { periods } from "@/lib/period";

/** Sets ?days= on the current page. `dates` comes from the server, so both renders agree on today. */
export function PeriodPicker({ days, dates }: { days: number; dates: string }) {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="h-12 justify-start gap-3 rounded-xl text-left">
          <CalendarDays className="size-5" aria-hidden />
          <span>
            <span className="block leading-tight font-semibold">Last {days} days</span>
            <span className="block text-[13px] leading-tight font-normal text-muted-foreground">{dates}</span>
          </span>
          <ChevronDown className="ml-2" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup
          value={String(days)}
          onValueChange={(value) => router.push(value === "30" ? pathname : `${pathname}?days=${value}`)}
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
