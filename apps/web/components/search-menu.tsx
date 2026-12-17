"use client";

import { Check, Search } from "lucide-react";
import { Popover } from "radix-ui";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Choice = {
  value: string;
  label: string;
  icon?: ReactNode;
  /** Other things people may type to find it, such as "UK". */
  keywords?: string[];
};

/** Longer lists than this can be searched. */
export const SEARCH_FROM = 6;

/** Lower case and without accents, so that "cote" finds "Côte d'Ivoire". */
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** The choices that match, best first: typing "oman" gives Oman before Romania. */
function find(choices: readonly Choice[], text: string) {
  const wanted = plain(text);
  if (!wanted) return choices;
  const rank = ({ label, keywords = [] }: Choice) => {
    const name = plain(label);
    if (name === wanted || keywords.some((k) => plain(k) === wanted)) return 0;
    if (name.startsWith(wanted)) return 1;
    if (name.split(/[\s(–-]+/).some((word) => word.startsWith(wanted))) return 2;
    return name.includes(wanted) || keywords.some((k) => plain(k).startsWith(wanted)) ? 3 : 4;
  };
  return choices
    .map((choice) => ({ choice, rank: rank(choice) }))
    .filter((c) => c.rank < 4)
    .toSorted((a, b) => a.rank - b.rank)
    .map((c) => c.choice);
}

/** A list with a search box, opened by `trigger`, which has to be a Popover.Trigger. */
export function SearchMenu({
  trigger,
  label,
  choices,
  chosen = [],
  onPick,
  multiple = false,
  align = "start",
  className,
}: {
  trigger: ReactNode;
  /** What is searched, for screen readers. */
  label: string;
  choices: readonly Choice[];
  chosen?: string[];
  onPick: (value: string) => void;
  /** Stays open, to tick several. */
  multiple?: boolean;
  align?: "start" | "end";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    // Modal, as the list couldn't be scrolled with the wheel inside a dialog otherwise.
    <Popover.Root open={open} onOpenChange={setOpen} modal>
      {trigger}
      <Popover.Portal>
        <Popover.Content
          align={align}
          sideOffset={4}
          collisionPadding={8}
          aria-label={label}
          className={cn(
            "z-50 flex max-h-[min(20rem,var(--radix-popover-content-available-height))] w-(--radix-popover-trigger-width) max-w-[calc(100vw-1rem)] min-w-52 flex-col rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none data-open:animate-in data-open:fade-in-0",
            className,
          )}
        >
          <SearchList
            label={label}
            choices={choices}
            chosen={chosen}
            multiple={multiple}
            onPick={(value) => {
              onPick(value);
              if (!multiple) setOpen(false);
            }}
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function SearchList({
  label,
  choices,
  chosen,
  multiple,
  onPick,
}: {
  label: string;
  choices: readonly Choice[];
  chosen: string[];
  multiple: boolean;
  onPick: (value: string) => void;
}) {
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const [active, setActive] = useState(() =>
    Math.max(
      0,
      choices.findIndex((c) => chosen.includes(c.value)),
    ),
  );
  const shown = find(choices, text);

  function show(index: number) {
    list.current?.children[index]?.scrollIntoView({ block: "nearest" });
  }
  function move(index: number) {
    setActive(index);
    show(index);
  }
  // Opens at the one that is chosen.
  useEffect(() => show(active), []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <div className="flex items-center gap-2 border-b px-3">
        <Search aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        <input
          role="combobox"
          aria-expanded
          aria-controls={id}
          aria-autocomplete="list"
          aria-activedescendant={shown[active] && `${id}-${active}`}
          aria-label={`Search ${label.toLowerCase()}`}
          placeholder="Search"
          autoComplete="off"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setActive(0);
            list.current?.scrollTo({ top: 0 });
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "ArrowDown") move(Math.min(active + 1, shown.length - 1));
            else if (e.key === "ArrowUp") move(Math.max(active - 1, 0));
            else if (e.key === "Enter") {
              if (shown[active]) onPick(shown[active].value);
            } else return;
            e.preventDefault();
          }}
          // 16px on phones, or iOS zooms in on the box.
          className="h-10 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm"
        />
      </div>
      <div
        ref={list}
        id={id}
        role="listbox"
        aria-label={label}
        aria-multiselectable={multiple || undefined}
        className="min-h-0 overflow-y-auto overscroll-contain p-1"
      >
        {shown.map((c, i) => (
          <div
            key={c.value}
            id={`${id}-${i}`}
            role="option"
            aria-selected={chosen.includes(c.value)}
            onPointerMove={() => setActive(i)}
            // Keeps the cursor in the search box.
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => onPick(c.value)}
            className={cn(
              "flex cursor-default items-center gap-1.5 rounded-md px-1.5 py-1.5 text-sm select-none",
              i === active && "bg-accent text-accent-foreground",
            )}
          >
            {c.icon}
            <span className="min-w-0 flex-1 truncate">{c.label}</span>
            {chosen.includes(c.value) && <Check aria-hidden className="size-4 shrink-0" />}
          </div>
        ))}
      </div>
      <p role="status" className={shown.length ? "sr-only" : "px-3 pt-2 pb-5 text-center text-sm text-muted-foreground"}>
        {shown.length ? "" : "Nothing matches"}
      </p>
    </>
  );
}
