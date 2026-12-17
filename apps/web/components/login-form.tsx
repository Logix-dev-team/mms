"use client";

import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { send, useSubmit } from "@/lib/client-api";
import { PasswordInput } from "./password-input";
import { ErrorNote, FormField } from "./shared";

/** Signs in, or makes the first account when there is none yet. */
export function LoginForm({ needsSetup }: { needsSetup: boolean }) {
  const { busy, error, run } = useSubmit();
  return (
    <form
      // Keeps the password out of the address if it is sent before the page's script has loaded.
      method="post"
      onSubmit={(e) => {
        e.preventDefault();
        const body = Object.fromEntries(new FormData(e.currentTarget));
        run(async () => {
          await send("POST", needsSetup ? "/auth/setup" : "/auth/login", body);
          // A full page load, so nothing from before signing in is reused.
          window.location.assign("/");
        });
      }}
    >
      <FieldGroup>
        {needsSetup && (
          <FormField label="Name">
            <Input name="name" required autoFocus maxLength={200} autoComplete="name" />
          </FormField>
        )}
        <FormField label="Email">
          <Input name="email" type="email" required autoFocus={!needsSetup} maxLength={200} autoComplete="username" />
        </FormField>
        <FormField label="Password" hint={needsSetup ? "At least 10 characters." : undefined}>
          <PasswordInput
            name="password"
            minLength={needsSetup ? 10 : undefined}
            autoComplete={needsSetup ? "new-password" : "current-password"}
          />
        </FormField>
        <ErrorNote>{error}</ErrorNote>
        <Button size="lg" disabled={busy}>
          {needsSetup ? "Create account" : "Sign in"}
        </Button>
      </FieldGroup>
    </form>
  );
}
