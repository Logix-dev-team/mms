"use client";

import { Check, Copy, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { send, useSubmit } from "@/lib/client-api";
import type { Invite, Member, Role } from "@/lib/types";
import { useMe } from "./me-provider";
import { Day, DeleteButton, Dropdown, ErrorNote, FormField, Modal } from "./shared";
import { UserAvatar } from "./user-avatar";

const choices = (roles: Role[]) => roles.filter((r) => r.mayGive).map((r) => ({ value: r.id, label: r.name }));

export function MemberRow({ member, roles }: { member: Member; roles: Role[] }) {
  const router = useRouter();
  const { user } = useMe();
  const { busy, error, run } = useSubmit();
  const isMe = member.id === user.id;
  // Someone whose role allows more than the user's own is out of reach.
  const mayChange = !isMe && roles.some((r) => r.id === member.role.id && r.mayGive);
  return (
    <li className="space-y-2 py-3.5 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-3">
        <UserAvatar name={member.name} avatar={member.avatar} className="size-10" />
        <div className="mr-auto min-w-0">
          <p className="truncate font-medium">
            {member.name} {isMe && <span className="font-normal text-muted-foreground">(you)</span>}
          </p>
          <p className="truncate text-sm text-muted-foreground">{member.email}</p>
        </div>
        {mayChange ? (
          <div className="flex items-center gap-2">
            <Dropdown
              aria-label={`Role of ${member.name}`}
              className="w-36"
              choices={choices(roles)}
              value={member.role.id}
              disabled={busy}
              onValueChange={(roleId) =>
                run(async () => {
                  await send("PATCH", `/members/${member.id}`, { roleId });
                  router.refresh();
                  toast.success(`${member.name} is now ${roles.find((r) => r.id === roleId)?.name}`);
                })
              }
            />
            <DeleteButton
              label="Remove"
              confirm={`Take ${member.name} out of this workspace? They lose access straight away. What they added stays.`}
              disabled={busy}
              onDelete={() =>
                run(async () => {
                  await send("DELETE", `/members/${member.id}`);
                  router.refresh();
                  toast.success(`${member.name} was removed`);
                })
              }
            />
          </div>
        ) : (
          <Badge variant="secondary" className="h-7 px-3 text-sm">
            {member.role.name}
          </Badge>
        )}
      </div>
      <ErrorNote>{error}</ErrorNote>
    </li>
  );
}

export function InviteRow({ invite }: { invite: Invite }) {
  const router = useRouter();
  const { busy, error, run } = useSubmit();
  const [now] = useState(Date.now);
  const expired = Date.parse(invite.expiresAt) < now;
  return (
    <li className="space-y-2 py-3.5 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto min-w-0">
          <p className="truncate font-medium">{invite.email}</p>
          <p className="text-sm text-muted-foreground" suppressHydrationWarning>
            {invite.role.name}, {expired ? "expired" : "link works until"} <Day iso={invite.expiresAt} />
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() =>
            run(async () => {
              await send("DELETE", `/invites/${invite.id}`);
              router.refresh();
              toast.success("Invite withdrawn");
            })
          }
        >
          Withdraw
        </Button>
      </div>
      <ErrorNote>{error}</ErrorNote>
    </li>
  );
}

export function InviteButton({ roles }: { roles: Role[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <UserPlus aria-hidden /> Invite someone
      </Button>
      {open && <InviteDialog roles={roles} onClose={() => setOpen(false)} />}
    </>
  );
}

function InviteDialog({ roles, onClose }: { roles: Role[]; onClose: () => void }) {
  const router = useRouter();
  const { busy, error, run } = useSubmit();
  const [sent, setSent] = useState<{ email: string; link: string }>();
  const [copied, setCopied] = useState(false);
  const options = choices(roles);
  // The last one allows the least to begin with.
  const [roleId, setRoleId] = useState(options.at(-1)?.value ?? "");

  if (sent) {
    return (
      <Modal title="Send them this link" onClose={onClose}>
        <div className="space-y-4">
          <p>
            No email is sent, so pass it on yourself. It works once, for <strong>{sent.email}</strong>, in the next 7
            days. You won&apos;t see it again.
          </p>
          <div className="flex gap-2">
            <Input aria-label="Invite link" readOnly value={sent.link} onFocus={(e) => e.target.select()} />
            <Button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(sent.link);
                  setCopied(true);
                } catch {
                  toast.error("Couldn't copy it. Select the link and copy it yourself.");
                }
              }}
            >
              {copied ? <Check aria-hidden /> : <Copy aria-hidden />} {copied ? "Copied" : "Copy"}
            </Button>
          </div>
          <Button variant="outline" onClick={onClose}>
            Done
          </Button>
        </div>
      </Modal>
    );
  }
  return (
    <Modal title="Invite someone" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const email = new FormData(e.currentTarget).get("email");
          run(async () => {
            const invite = await send<{ email: string; token: string }>("POST", "/invites", { email, roleId });
            setSent({ email: invite.email, link: `${window.location.origin}/portal/invite#${invite.token}` });
            router.refresh();
          });
        }}
      >
        <FormField label="Email">
          <Input name="email" type="email" required maxLength={200} autoComplete="off" />
        </FormField>
        <FormField label="Role" hint="What they can see and do. You can change it at any time.">
          <Dropdown choices={options} value={roleId} onValueChange={setRoleId} />
        </FormField>
        <ErrorNote>{error}</ErrorNote>
        <div className="flex gap-2 pt-1">
          <Button disabled={busy}>Create invite link</Button>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}
