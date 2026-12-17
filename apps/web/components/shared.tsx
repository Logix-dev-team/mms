"use client";

import { CircleAlert } from "lucide-react";
import { Slot } from "radix-ui";
import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { imageSrc } from "@/lib/colors";
import { cn } from "@/lib/utils";

/** A label, its control and an optional hint. The control is the only child and receives the id. */
export function FormField({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Slot.Root id={id} aria-describedby={hint && `${id}-hint`}>
        {children}
      </Slot.Root>
      {hint && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
    </Field>
  );
}

type Choice = { value: string; label: string; icon?: ReactNode };

/** A dropdown. Extra props, such as an id or aria-label, go to the part that is clicked. */
export function Dropdown({
  choices,
  name,
  value,
  defaultValue,
  onValueChange,
  prefix,
  placeholder,
  required,
  className,
  ...trigger
}: {
  choices: readonly Choice[];
  name?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Shown before the chosen value, such as "Color:". */
  prefix?: string;
  /** Shown until something is chosen. */
  placeholder?: string;
  required?: boolean;
} & Omit<ComponentProps<typeof SelectTrigger>, "name" | "value" | "defaultValue">) {
  return (
    <Select name={name} value={value} defaultValue={defaultValue} onValueChange={onValueChange} required={required}>
      <SelectTrigger className={cn("w-full bg-background", className)} {...trigger}>
        {prefix && <span className="text-muted-foreground">{prefix}</span>}
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {choices.map((c) => (
          <SelectItem key={c.value} value={c.value}>
            {c.icon}
            {c.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function ErrorNote({ children }: { children?: string }) {
  if (!children) return null;
  return (
    <Alert variant="destructive" className="border-destructive/30 bg-destructive/5">
      <CircleAlert />
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}

/** A dialog that is open for as long as it is rendered. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle className="pr-8">{title}</DialogTitle>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

/** A delete button that asks again before acting. */
export function DeleteButton({
  label,
  confirm,
  disabled,
  onDelete,
}: {
  label: string;
  confirm: string;
  disabled?: boolean;
  onDelete: () => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="destructive" disabled={disabled}>
          {label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{label}?</AlertDialogTitle>
          <AlertDialogDescription>{confirm}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onDelete}>
            {label}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function Thumb({ src, name, className }: { src: string | null; name: string; className: string }) {
  const [failedSrc, setFailedSrc] = useState<string>();
  const box = cn("shrink-0 rounded-lg border bg-muted", className);
  if (!src || src === failedSrc) {
    return (
      <span aria-hidden className={cn(box, "grid place-items-center font-semibold text-muted-foreground")}>
        {[...name][0]?.toUpperCase()}
      </span>
    );
  }
  return (
    // Images can be on any host, which next/image doesn't allow.
    <img
      src={imageSrc(src)}
      alt=""
      referrerPolicy="no-referrer"
      className={cn(box, "object-cover")}
      onError={() => setFailedSrc(src)}
    />
  );
}

/** Shown in the viewer's own time zone, so the server's first render may differ. */
export function When({ iso }: { iso: string }) {
  return (
    <time dateTime={iso} suppressHydrationWarning>
      {new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
    </time>
  );
}
