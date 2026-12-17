import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div role="status">
      <span className="sr-only">Loading…</span>
      <Skeleton className="mb-6 h-8 w-56" />
      <Skeleton className="mb-6 h-28 w-full" />
      <Skeleton className="h-72 w-full" />
    </div>
  );
}
