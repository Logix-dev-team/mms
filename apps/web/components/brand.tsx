import Image from "next/image";
import { cn } from "@/lib/utils";

export const systemName = "Marketplace Management System";

/** The Logix Contact logo with the name of this system under it. */
export function Brand({ className }: { className?: string }) {
  return (
    <span className={cn("block w-44", className)}>
      <Image src="/brand/logo.webp" alt="Logix Contact" width={780} height={156} priority className="h-auto w-full" />
      <span className="mt-1 block text-[11.5px] leading-tight font-medium whitespace-nowrap text-muted-foreground">
        {systemName}
      </span>
    </span>
  );
}
