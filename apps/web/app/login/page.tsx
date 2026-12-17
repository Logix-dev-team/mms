import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Brand, systemName } from "@/components/brand";
import { LoginForm } from "@/components/login-form";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { get } from "@/lib/server-api";
import type { User } from "@/lib/types";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  const { user, needsSetup } = await get<{ user: User | null; needsSetup: boolean }>("/auth/status");
  if (user) redirect("/");
  return (
    <main className="grid min-h-svh place-items-center bg-muted px-4 py-10">
      <div className="w-full max-w-sm">
        <Brand className="mx-auto mb-8 w-56 [&>span]:text-center [&>span]:text-sm" />
        <Card className="[--card-spacing:--spacing(6)]">
          <CardHeader>
            <h1 className="text-xl font-semibold">{needsSetup ? "Create your account" : "Sign in"}</h1>
            <CardDescription>
              {needsSetup
                ? `This is the first account for the ${systemName}.`
                : "Use your email and password to continue."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <LoginForm needsSetup={needsSetup} />
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
