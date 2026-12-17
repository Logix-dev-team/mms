"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { send, useSubmit } from "@/lib/client-api";
import { FrontPage } from "./front-page";
import { PasswordInput } from "./password-input";
import { ErrorNote, FormField } from "./shared";

type Opened = { email: string; workspace: string; role: string; hasAccount: boolean; signedIn: boolean };

/** Joins a workspace. The token comes after the # of the address, a part browsers don't send to servers. */
export function InviteForm() {
  const { busy, error, run } = useSubmit();
  const [invite, setInvite] = useState<Opened & { token: string }>();
  const [problem, setProblem] = useState<string>();

  useEffect(() => {
    const token = window.location.hash.slice(1);
    const opened = token
      ? send<Opened>("POST", "/invites/open", { token })
      : Promise.reject(new Error("This link is incomplete. Copy all of it, or ask for a new one."));
    opened.then((found) => setInvite({ ...found, token })).catch((e: Error) => setProblem(e.message));
  }, []);

  if (problem) {
    return (
      <FrontPage title="This invite doesn't work" description={problem}>
        <Button asChild variant="outline">
          <Link href="/portal">Go to sign-in</Link>
        </Button>
      </FrontPage>
    );
  }
  if (!invite) {
    return (
      <FrontPage title="Join a workspace" description="Opening your invite…">
        {null}
      </FrontPage>
    );
  }
  const { token, email, workspace, role, hasAccount, signedIn } = invite;
  return (
    <FrontPage title={`Join ${workspace}`} description={`You're invited as ${role}.`}>
      <form
        method="post"
        onSubmit={(e) => {
          e.preventDefault();
          const form = Object.fromEntries(new FormData(e.currentTarget));
          run(async () => {
            await send("POST", "/invites/accept", { token, name: form.name, password: form.password });
            window.location.assign("/portal");
          });
        }}
      >
        <FieldGroup>
          <FormField label="Email">
            <Input name="email" type="email" readOnly value={email} autoComplete="username" className="bg-muted" />
          </FormField>
          {!hasAccount && (
            <FormField label="Your name">
              <Input name="name" required autoFocus maxLength={200} autoComplete="name" />
            </FormField>
          )}
          {!signedIn && (
            <FormField
              label={hasAccount ? "Password" : "Choose a password"}
              hint={hasAccount ? "You already have an account with this email." : "At least 10 characters."}
            >
              <PasswordInput
                name="password"
                minLength={hasAccount ? undefined : 10}
                autoComplete={hasAccount ? "current-password" : "new-password"}
              />
            </FormField>
          )}
          <ErrorNote>{error}</ErrorNote>
          <Button size="lg" disabled={busy}>
            Join {workspace}
          </Button>
        </FieldGroup>
      </form>
    </FrontPage>
  );
}
