import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FrontPage } from "@/components/front-page";
import { LoginForm } from "@/components/login-form";
import { get } from "@/lib/server-api";
import type { AuthStatus } from "@/lib/types";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  const { user, isFirst, canSignUp } = await get<AuthStatus>("/auth/status");
  if (user) redirect("/portal");
  if (isFirst) redirect("/portal/signup");
  return (
    <FrontPage
      title="Sign in"
      description="Use your email and password to continue."
      footer={
        canSignUp && (
          <>
            New here?{" "}
            <Link href="/portal/signup" className="font-medium text-link hover:underline">
              Create an account
            </Link>
          </>
        )
      }
    >
      <LoginForm signingUp={false} />
    </FrontPage>
  );
}
