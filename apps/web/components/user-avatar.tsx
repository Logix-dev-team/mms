import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { imageSrc } from "@/lib/colors";
import { cn } from "@/lib/utils";

/** The person's photo, or their initials on brand blue. */
export function UserAvatar({ name, avatar, className }: { name: string; avatar: string | null; className?: string }) {
  const words = name.trim().split(/\s+/);
  const initials = [words[0], words.length > 1 ? words.at(-1) : ""].map((w) => [...(w ?? "")][0] ?? "").join("");
  return (
    <Avatar className={cn("size-9", className)}>
      {avatar && <AvatarImage src={imageSrc(avatar)} alt="" />}
      <AvatarFallback className="bg-primary text-[0.85em] font-semibold text-primary-foreground uppercase">
        {initials}
      </AvatarFallback>
    </Avatar>
  );
}
