import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FrontPage } from "@/components/front-page";
import { LoginForm } from "@/components/login-form";
import { get } from "@/lib/server-api";
import type { AuthStatus } from "@/lib/types";

export const metadata: Metadata = { title: "Create an account" };

export default async function SignUpPage() {
  const { user, isFirst, canSignUp } = await get<AuthStatus>("/auth/status");
  if (user) redirect("/portal");
  if (!canSignUp) redirect("/portal/login");
  return (
    <FrontPage
      title="Create your account"
      description="You get a workspace of your own, which only you and the people you invite can see."
      footer={
        !isFirst && (
          <>
            Have an account?{" "}
            <Link href="/portal/login" className="font-medium text-link hover:underline">
              Sign in
            </Link>
          </>
        )
      }
    >
      <LoginForm signingUp />
    </FrontPage>
  );
}
