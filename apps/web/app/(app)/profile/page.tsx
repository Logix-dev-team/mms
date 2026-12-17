import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { PasswordForm, ProfileForm } from "@/components/profile-forms";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { get } from "@/lib/server-api";
import type { User } from "@/lib/types";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await get<User>("/auth/me");
  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title="Profile" />
      <Card>
        <CardHeader>
          <CardTitle>Your details</CardTitle>
        </CardHeader>
        <CardContent>
          <ProfileForm user={user} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Password</CardTitle>
          <CardDescription>Changing it signs you out on every other device.</CardDescription>
        </CardHeader>
        <CardContent>
          <PasswordForm email={user.email} />
        </CardContent>
      </Card>
    </div>
  );
}
