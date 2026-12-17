"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** A short field that adds one value, or several separated by commas. */
export function AddValue({
  label,
  placeholder,
  onAdd,
}: {
  label: string;
  placeholder: string;
  onAdd: (text: string) => void;
}) {
  const [text, setText] = useState("");
  function add() {
    if (text.trim()) onAdd(text);
    setText("");
  }
  return (
    <span className="relative">
      <Input
        aria-label={label}
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) add();
        }}
        onBlur={add}
        className="h-8 w-36 rounded-full bg-background pr-8"
      />
      <Plus aria-hidden className="pointer-events-none absolute top-2 right-2.5 size-4 text-muted-foreground" />
    </span>
  );
}

/** A value that can be taken away. */
export function ValueTag({ value, onRemove }: { value: string; onRemove: () => void }) {
  return (
    <span className="inline-flex h-8 items-center rounded-full border border-primary/30 bg-accent pl-3 text-sm font-medium">
      {value}
      <button
        type="button"
        aria-label={`Remove ${value}`}
        className="grid size-8 place-items-center rounded-full text-muted-foreground hover:text-destructive focus-visible:outline-2"
        onClick={onRemove}
      >
        <X aria-hidden className="size-3.5" />
      </button>
    </span>
  );
}

/** A value that is switched on or off. */
export function ValueToggle({ value, on, onToggle }: { value: string; on: boolean; onToggle: () => void }) {
  return (
    <Button
      type="button"
      size="sm"
      variant={on ? "default" : "outline"}
      aria-pressed={on}
      className={cn("min-w-11", !on && "border-dashed text-muted-foreground line-through")}
      onClick={onToggle}
    >
      {value}
    </Button>
  );
}
