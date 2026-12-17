"use client";

import { ImagePlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { send, useSubmit } from "@/lib/client-api";
import { imageSrc } from "@/lib/colors";
import { useUploader } from "./image-inputs";
import { useSettings } from "./me-provider";
import { ErrorNote, FormField } from "./shared";

export function NewWorkspaceForm() {
  const { busy, error, run } = useSubmit();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const name = new FormData(e.currentTarget).get("name");
        run(async () => {
          await send("POST", "/workspaces", { name });
          window.location.assign("/portal");
        });
      }}
    >
      <FieldGroup>
        <FormField label="Business name">
          <Input name="name" required autoFocus maxLength={200} autoComplete="organization" />
        </FormField>
        <ErrorNote>{error}</ErrorNote>
        <Button size="lg" disabled={busy}>
          Create workspace
        </Button>
      </FieldGroup>
    </form>
  );
}

export function SignOutButton({ email }: { email: string }) {
  const { busy, error, run } = useSubmit();
  return (
    <>
      <Button
        variant="outline"
        disabled={busy}
        onClick={() =>
          run(async () => {
            await send("POST", "/auth/logout");
            window.location.assign("/portal/login");
          })
        }
      >
        Sign out
      </Button>
      <span className="mt-2 block text-sm">Signed in as {email}</span>
      <ErrorNote>{error}</ErrorNote>
    </>
  );
}

/** The workspace's name and logo. */
export function WorkspaceForm() {
  const router = useRouter();
  const workspace = useSettings();
  const { busy, error, run } = useSubmit();
  const uploader = useUploader();
  const [logo, setLogo] = useState(workspace.logo);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const name = new FormData(e.currentTarget).get("name");
        run(async () => {
          await send("PATCH", "/workspace", { name, logo });
          router.refresh();
          toast.success("Workspace saved");
        });
      }}
    >
      <FieldGroup>
        <div>
          <p className="mb-2 text-sm font-medium">Logo</p>
          <div className="flex flex-wrap items-center gap-4">
            <div className="grid h-20 w-52 place-items-center rounded-xl border bg-background p-3">
              {logo ? (
                <img src={imageSrc(logo)} alt="Your logo" className="max-h-full max-w-full object-contain" />
              ) : (
                <ImagePlus aria-hidden className="size-6 text-muted-foreground" />
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                asChild
                variant="outline"
                className="cursor-pointer focus-within:ring-3 focus-within:ring-ring/50"
              >
                <label>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    disabled={uploader.uploading}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      const path = file && (await uploader.upload(file));
                      if (path) setLogo(path);
                    }}
                  />
                  {uploader.uploading ? "Uploading…" : logo ? "Change logo" : "Add logo"}
                </label>
              </Button>
              {logo && (
                <Button type="button" variant="ghost" onClick={() => setLogo(null)}>
                  Remove logo
                </Button>
              )}
            </div>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Shown at the top of the menu for everyone here. A wide PNG with a clear background looks best.
          </p>
        </div>
        <FormField label="Name">
          <Input name="name" required maxLength={200} defaultValue={workspace.name} />
        </FormField>
        <ErrorNote>{error ?? uploader.error}</ErrorNote>
        <Button className="w-fit" disabled={busy || uploader.uploading}>
          Save workspace
        </Button>
      </FieldGroup>
    </form>
  );
}
