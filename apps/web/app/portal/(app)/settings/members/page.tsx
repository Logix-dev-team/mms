import type { Metadata } from "next";
import { InviteButton, InviteRow, MemberRow } from "@/components/members";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { plural } from "@/lib/format";
import { get } from "@/lib/server-api";
import type { Invite, Member, Role } from "@/lib/types";

export const metadata: Metadata = { title: "Members" };

export default async function MembersPage() {
  const [members, roles, invites] = await Promise.all([
    get<Member[]>("/members"),
    get<Role[]>("/roles"),
    get<Invite[]>("/invites"),
  ]);
  return (
    <div className="max-w-3xl space-y-6">
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle>{plural(members.length, "member")}</CardTitle>
          <InviteButton roles={roles} />
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {members.map((m) => (
              <MemberRow key={m.id} member={m} roles={roles} />
            ))}
          </ul>
        </CardContent>
      </Card>
      {invites.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Invited</CardTitle>
            <CardDescription>They join once they open their link. Lost it? Invite them again for a new one.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {invites.map((i) => (
                <InviteRow key={i.id} invite={i} />
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
