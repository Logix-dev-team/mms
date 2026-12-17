"use client";

import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { send, useSubmit } from "@/lib/client-api";
import { PasswordInput } from "./password-input";
import { ErrorNote, FormField } from "./shared";

/** Signs in, or opens an account with its own workspace. */
export function LoginForm({ signingUp }: { signingUp: boolean }) {
  const { busy, error, run } = useSubmit();
  return (
    <form
      // Keeps the password out of the address if it is sent before the page's script has loaded.
      method="post"
      onSubmit={(e) => {
        e.preventDefault();
        const body = Object.fromEntries(new FormData(e.currentTarget));
        run(async () => {
          await send("POST", signingUp ? "/auth/signup" : "/auth/login", body);
          // A full page load, so nothing from before signing in is reused.
          window.location.assign("/portal");
        });
      }}
    >
      <FieldGroup>
        {signingUp && (
          <FormField label="Your name">
            <Input name="name" required autoFocus maxLength={200} autoComplete="name" />
          </FormField>
        )}
        {signingUp && (
          <FormField label="Business name" hint="What your workspace is called. You can change it and add a logo later.">
            <Input name="workspace" required maxLength={200} autoComplete="organization" />
          </FormField>
        )}
        <FormField label="Email">
          <Input name="email" type="email" required autoFocus={!signingUp} maxLength={200} autoComplete="username" />
        </FormField>
        <FormField label="Password" hint={signingUp ? "At least 10 characters." : undefined}>
          <PasswordInput
            name="password"
            minLength={signingUp ? 10 : undefined}
            autoComplete={signingUp ? "new-password" : "current-password"}
          />
        </FormField>
        <ErrorNote>{error}</ErrorNote>
        <Button size="lg" disabled={busy}>
          {signingUp ? "Create account" : "Sign in"}
        </Button>
      </FieldGroup>
    </form>
  );
}
