"use client";

import { MoreHorizontal, Pencil } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { send, useSubmit } from "@/lib/client-api";
import { orderName } from "@/lib/orders";
import type { Order, OrderStatus } from "@/lib/types";
import { useCan } from "./me-provider";
import { OrderFields, readOrderFields } from "./order-fields";
import { ErrorNote, FormField, Modal } from "./shared";

type Target = Pick<Order, "id" | "number" | "reference" | "status" | "trackingNumber">;
type Action = { to: OrderStatus; label: string; done: string };

/** What can be done next. The API has the same rules, in routes/orders.ts. */
const actions: Record<OrderStatus, Action[]> = {
  new: [
    { to: "shipped", label: "Mark as shipped", done: "marked as shipped" },
    { to: "cancelled", label: "Cancel order", done: "cancelled" },
  ],
  shipped: [
    { to: "delivered", label: "Mark as delivered", done: "marked as delivered" },
    { to: "returned", label: "Record a return", done: "marked as returned" },
    { to: "new", label: "Move back to pending", done: "moved back to pending" },
  ],
  delivered: [
    { to: "returned", label: "Record a return", done: "marked as returned" },
    { to: "shipped", label: "Move back to shipped", done: "moved back to shipped" },
  ],
  cancelled: [],
  returned: [],
};

/** The menu at the end of an order's row. */
export function OrderMenu({ order }: { order: Target }) {
  const can = useCan();
  const [action, setAction] = useState<Action>();
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for order ${orderName(order)}`}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem asChild>
            <Link href={`/portal/orders/${order.id}`}>Open order</Link>
          </DropdownMenuItem>
          {can("orders.manage") &&
            actions[order.status].map((a) => (
              <DropdownMenuItem key={a.to} onSelect={() => setAction(a)}>
                {a.label}
              </DropdownMenuItem>
            ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {action && <StatusDialog order={order} action={action} onClose={() => setAction(undefined)} />}
    </>
  );
}

/** The same actions as buttons, with editing, for an order's own page. */
export function OrderButtons({ order }: { order: Omit<Order, "items"> }) {
  const can = useCan();
  const [action, setAction] = useState<Action>();
  const [editing, setEditing] = useState(false);
  if (!can("orders.manage")) return null;
  return (
    <>
      <Button variant="outline" onClick={() => setEditing(true)}>
        <Pencil aria-hidden /> Edit details
      </Button>
      {actions[order.status].toReversed().map((a) => (
        <Button
          key={a.to}
          variant={a.to === "cancelled" ? "destructive" : a === actions[order.status][0] ? "default" : "outline"}
          onClick={() => setAction(a)}
        >
          {a.label}
        </Button>
      ))}
      {action && <StatusDialog order={order} action={action} onClose={() => setAction(undefined)} />}
      {editing && <EditOrderDialog order={order} onClose={() => setEditing(false)} />}
    </>
  );
}

function StatusDialog({ order, action, onClose }: { order: Target; action: Action; onClose: () => void }) {
  const router = useRouter();
  const { busy, error, run } = useSubmit();
  const [tracking, setTracking] = useState(order.trackingNumber);
  const [restock, setRestock] = useState(true);
  const { to, label, done } = action;

  return (
    <Modal title={`${label}: ${orderName(order)}`} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await send("POST", `/orders/${order.id}/status`, {
              status: to,
              ...(to === "shipped" && { trackingNumber: tracking }),
              ...(to === "returned" && { restock }),
            });
            router.refresh();
            toast.success(`Order ${orderName(order)} ${done}`);
            onClose();
          });
        }}
      >
        {to === "shipped" && (
          <FormField label="Tracking number (optional)">
            <Input maxLength={200} value={tracking} onChange={(e) => setTracking(e.target.value)} />
          </FormField>
        )}
        {to === "delivered" && <p>The customer has received this order.</p>}
        {to === "new" && <p>Use this if the order was marked as shipped by mistake.</p>}
        {to === "cancelled" && (
          <p>Its items go back into stock, and it no longer counts as a sale. This can&apos;t be undone.</p>
        )}
        {to === "returned" && (
          <>
            <label className="flex items-center gap-2.5 font-medium">
              <Checkbox checked={restock} onCheckedChange={(on) => setRestock(on === true)} />
              Put the items back into stock
            </label>
            <p className="text-sm text-muted-foreground">
              Untick this if they can&apos;t be sold again. The whole order is marked as returned, which can&apos;t be
              undone.
            </p>
          </>
        )}
        <ErrorNote>{error}</ErrorNote>
        <div className="flex gap-2 pt-1">
          <Button variant={to === "cancelled" ? "destructive" : "default"} disabled={busy}>
            {label}
          </Button>
          <Button type="button" variant="outline" onClick={onClose}>
            {to === "cancelled" ? "Keep it" : "Close"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function EditOrderDialog({ order, onClose }: { order: Omit<Order, "items">; onClose: () => void }) {
  const router = useRouter();
  const { busy, error, run } = useSubmit();
  return (
    <Modal title="Edit order details" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          run(async () => {
            await send("PATCH", `/orders/${order.id}`, {
              ...readOrderFields(form),
              trackingNumber: String(form.get("trackingNumber")),
            });
            router.refresh();
            onClose();
          });
        }}
      >
        <OrderFields order={order} />
        <FormField label="Tracking number (optional)">
          <Input name="trackingNumber" maxLength={200} defaultValue={order.trackingNumber} />
        </FormField>
        <ErrorNote>{error}</ErrorNote>
        <div className="flex gap-2 pt-1">
          <Button disabled={busy}>Save changes</Button>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}
