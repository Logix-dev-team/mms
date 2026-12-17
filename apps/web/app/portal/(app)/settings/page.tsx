import type { Metadata } from "next";
import Link from "next/link";
import { AdTargetForm, DefaultsForm, OtherSessions } from "@/components/settings-forms";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { UserAvatar } from "@/components/user-avatar";
import { WorkspaceForm } from "@/components/workspace-forms";
import { getMe } from "@/lib/me";
import { get } from "@/lib/server-api";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const [{ user, role, workspace, permissions }, { others }] = await Promise.all([
    getMe(),
    get<{ others: number }>("/auth/sessions"),
  ]);
  return (
    <div className="max-w-3xl space-y-6">
      {permissions.includes("settings.manage") && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Workspace</CardTitle>
            </CardHeader>
            <CardContent>
              <WorkspaceForm />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Defaults</CardTitle>
              <CardDescription>
                What the forms start with. You can still change it each time, and nothing you&apos;ve already added
                changes.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DefaultsForm />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Advertising</CardTitle>
              <CardDescription>Campaigns that reach this target show in green on PPC & Advertising.</CardDescription>
            </CardHeader>
            <CardContent>
              <AdTargetForm />
            </CardContent>
          </Card>
        </>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Your account</CardTitle>
          <CardDescription>
            You are {role.name} in {workspace.name}.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex flex-wrap items-center gap-3 border-b pb-5">
            <UserAvatar name={user.name} avatar={user.avatar} className="size-11" />
            <div className="mr-auto min-w-0">
              <p className="truncate font-semibold">{user.name}</p>
              <p className="truncate text-sm text-muted-foreground">{user.email}</p>
            </div>
            <Button asChild variant="outline">
              <Link href="/portal/profile">Edit profile or password</Link>
            </Button>
          </div>
          <OtherSessions others={others} />
        </CardContent>
      </Card>
    </div>
  );
}
