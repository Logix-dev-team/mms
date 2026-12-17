"use client";

import { Check, Minus, Pencil, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { send, useSubmit } from "@/lib/client-api";
import { plural } from "@/lib/format";
import { permissionCount, permissionGroups, toggle } from "@/lib/permissions";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useCan, useMe } from "./me-provider";
import { DeleteButton, ErrorNote, FormField, Modal } from "./shared";

export function RoleCard({ role }: { role: Role }) {
  const me = useMe();
  const mine = role.id === me.role.id;
  return (
    <li>
      <Card className="gap-3">
        <CardHeader className="flex items-start justify-between gap-3">
          <div>
            <CardTitle>{role.name}</CardTitle>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {plural(role.memberCount, "member")},{" "}
              {role.permissions.length === permissionCount
                ? "everything allowed"
                : `${role.permissions.length} of ${permissionCount} allowed`}
            </p>
          </div>
          {role.isOwner || mine || !role.mayGive ? (
            <span className="text-sm text-muted-foreground">{mine ? "Your role" : role.isOwner && "Fixed"}</span>
          ) : (
            <RoleButton role={role} />
          )}
        </CardHeader>
        <CardContent className="space-y-3">
          {permissionGroups.map((group) => (
            <div key={group.label}>
              <p className="text-[13px] font-medium text-muted-foreground">{group.label}</p>
              <ul className="mt-1 space-y-1 text-sm">
                {group.items.map(({ key, label }) => {
                  const on = role.permissions.includes(key);
                  return (
                    <li key={key} className={cn("flex items-center gap-2", !on && "text-muted-foreground")}>
                      {on ? (
                        <Check aria-hidden className="size-4 shrink-0 text-ok" strokeWidth={3} />
                      ) : (
                        <Minus aria-hidden className="size-4 shrink-0" />
                      )}
                      {label}
                      {!on && <span className="sr-only">, not allowed</span>}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </CardContent>
      </Card>
    </li>
  );
}

/** Adds a role, or edits the one it is given. */
export function RoleButton({ role }: { role?: Role }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {role ? (
        <Button variant="outline" size="sm" aria-label={`Edit ${role.name}`} onClick={() => setOpen(true)}>
          <Pencil aria-hidden /> Edit
        </Button>
      ) : (
        <Button onClick={() => setOpen(true)}>
          <Plus aria-hidden /> Add role
        </Button>
      )}
      {open && <RoleDialog role={role} onClose={() => setOpen(false)} />}
    </>
  );
}

function RoleDialog({ role, onClose }: { role?: Role; onClose: () => void }) {
  const router = useRouter();
  const can = useCan();
  const { busy, error, run } = useSubmit();
  const [chosen, setChosen] = useState(role?.permissions ?? []);
  return (
    <Modal title={role ? `Edit ${role.name}` : "Add role"} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const name = String(new FormData(e.currentTarget).get("name"));
          run(async () => {
            const body = { name, permissions: chosen };
            await (role ? send("PATCH", `/roles/${role.id}`, body) : send("POST", "/roles", body));
            router.refresh();
            toast.success(`${name.trim()} saved`);
            onClose();
          });
        }}
      >
        <FormField label="Role name">
          <Input name="name" required maxLength={200} placeholder="Such as Accountant" defaultValue={role?.name} />
        </FormField>
        {permissionGroups.map((group) => (
          <fieldset key={group.label}>
            <legend className="mb-2 text-sm font-semibold">{group.label}</legend>
            <div className="space-y-2.5">
              {group.items.map(({ key, label, hint }) => (
                <label key={key} className={cn("flex items-start gap-2.5", !can(key) && "opacity-50")}>
                  <Checkbox
                    className="mt-0.5"
                    checked={chosen.includes(key)}
                    // Nobody can give what they don't have.
                    disabled={!can(key)}
                    onCheckedChange={(on) => setChosen(toggle(chosen, key, on === true))}
                  />
                  <span>
                    {label}
                    {hint && <span className="block text-[13px] text-muted-foreground">{hint}</span>}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <ErrorNote>{error}</ErrorNote>
        <div className="flex gap-2 pt-1">
          <Button disabled={busy}>{role ? "Save changes" : "Add role"}</Button>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </div>
        {role && (
          <div className="border-t pt-3">
            <DeleteButton
              label="Delete role"
              confirm={`Delete the role ${role.name}? Members who have it need another one first.`}
              disabled={busy}
              onDelete={() =>
                run(async () => {
                  await send("DELETE", `/roles/${role.id}`);
                  router.refresh();
                  onClose();
                })
              }
            />
          </div>
        )}
      </form>
    </Modal>
  );
}
