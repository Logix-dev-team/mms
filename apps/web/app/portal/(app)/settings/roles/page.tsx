import type { Metadata } from "next";
import { RoleCard, RoleButton } from "@/components/roles";
import { get } from "@/lib/server-api";
import type { Role } from "@/lib/types";

export const metadata: Metadata = { title: "Roles & permissions" };

export default async function RolesPage() {
  const roles = await get<Role[]>("/roles");
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose text-muted-foreground">
          A role is a set of permissions. Changing one applies to everyone who has it, straight away.
        </p>
        <RoleButton />
      </div>
      <ul className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
        {roles.map((role) => (
          <RoleCard key={role.id} role={role} />
        ))}
      </ul>
    </>
  );
}
