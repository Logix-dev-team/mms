"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { send, useSubmit } from "@/lib/client-api";
import type { User } from "@/lib/types";
import { useUploader } from "./image-inputs";
import { PasswordInput } from "./password-input";
import { ErrorNote, FormField } from "./shared";
import { UserAvatar } from "./user-avatar";

export function ProfileForm({ user }: { user: User }) {
  const router = useRouter();
  const { busy, error, run } = useSubmit();
  const uploader = useUploader();
  const [name, setName] = useState(user.name);
  const [avatar, setAvatar] = useState(user.avatar);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const email = new FormData(e.currentTarget).get("email");
        run(async () => {
          await send("PATCH", "/auth/me", { name, email, avatar });
          router.refresh();
          toast.success("Profile saved");
        });
      }}
    >
      <FieldGroup>
        <div className="flex items-center gap-4">
          <UserAvatar name={name || user.name} avatar={avatar} className="size-16 text-xl" />
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" className="cursor-pointer focus-within:ring-3 focus-within:ring-ring/50">
              <label>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  disabled={uploader.uploading}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    const path = file && (await uploader.upload(file));
                    if (path) setAvatar(path);
                  }}
                />
                {uploader.uploading ? "Uploading…" : avatar ? "Change photo" : "Add photo"}
              </label>
            </Button>
            {avatar && (
              <Button type="button" variant="ghost" onClick={() => setAvatar(null)}>
                Remove photo
              </Button>
            )}
          </div>
        </div>
        <FormField label="Name">
          <Input required maxLength={200} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
        </FormField>
        <FormField label="Email" hint="You sign in with this.">
          <Input name="email" type="email" required maxLength={200} autoComplete="email" defaultValue={user.email} />
        </FormField>
        <ErrorNote>{error ?? uploader.error}</ErrorNote>
        <Button className="w-fit" disabled={busy || uploader.uploading}>
          Save profile
        </Button>
      </FieldGroup>
    </form>
  );
}

export function PasswordForm({ email }: { email: string }) {
  const { busy, error, run } = useSubmit();
  return (
    <form
      method="post"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const body = Object.fromEntries(new FormData(form));
        run(async () => {
          await send("POST", "/auth/password", body);
          form.reset();
          toast.success("Password changed");
        });
      }}
    >
      {/* Tells password managers which account this is for. */}
      <input type="text" autoComplete="username" value={email} readOnly hidden />
      <FieldGroup>
        <FormField label="Current password">
          <PasswordInput name="currentPassword" autoComplete="current-password" />
        </FormField>
        <FormField label="New password" hint="At least 10 characters.">
          <PasswordInput name="newPassword" minLength={10} autoComplete="new-password" />
        </FormField>
        <ErrorNote>{error}</ErrorNote>
        <Button className="w-fit" disabled={busy}>
          Change password
        </Button>
      </FieldGroup>
    </form>
  );
}
