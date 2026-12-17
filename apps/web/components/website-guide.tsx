"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { websiteGuide } from "@/lib/website-guide";

/** The instructions for a developer, to read here or to send on. */
export function WebsiteGuide() {
  const [copied, setCopied] = useState<boolean>();
  return (
    <div className="space-y-3">
      <p>
        Your developer adds one address to your website that Stoklix can read. Send them the instructions, and they give
        you back the address and a key.
      </p>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button
          type="button"
          variant="outline"
          className="text-foreground"
          onClick={() =>
            navigator.clipboard.writeText(websiteGuide).then(
              () => setCopied(true),
              () => setCopied(false),
            )
          }
        >
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />} Copy the instructions
        </Button>
        <span role="status">{copied ? "Copied. Paste them in a message." : copied === false && "Your browser didn't allow it. Copy them from below."}</span>
      </div>
      <details>
        <summary className="cursor-pointer font-medium text-foreground">Read them here</summary>
        <pre className="mt-2 max-h-64 overflow-y-auto rounded-lg bg-muted p-3 font-mono text-xs whitespace-pre-wrap break-words text-foreground select-all">
          {websiteGuide}
        </pre>
      </details>
    </div>
  );
}
