import { CircleCheck, CircleX, Hourglass, RefreshCw, Truck, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { OrderStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const statuses: Record<OrderStatus, { label: string; icon: LucideIcon; className: string }> = {
  new: { label: "Pending", icon: Hourglass, className: "bg-low-soft text-low-text" },
  shipped: { label: "Shipped", icon: Truck, className: "bg-accent text-link" },
  delivered: { label: "Delivered", icon: CircleCheck, className: "bg-ok-soft text-ok" },
  cancelled: { label: "Cancelled", icon: CircleX, className: "bg-out-soft text-destructive" },
  returned: { label: "Returned", icon: RefreshCw, className: "bg-return-soft text-return" },
};

export const orderStatusChoices = Object.entries(statuses).map(([value, { label }]) => ({ value, label }));

export function OrderStatusTag({ status }: { status: OrderStatus }) {
  const { label, icon: Icon, className } = statuses[status];
  return (
    <Badge className={cn("h-6 gap-1.5 px-2 text-[13px] [&>svg]:size-3.5!", className)}>
      <Icon aria-hidden /> {label}
    </Badge>
  );
}
