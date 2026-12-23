import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const requestStyles = {
  REQUESTED: "border-slate-200 bg-slate-100 text-slate-700",
  APPROVED: "border-sky-200 bg-sky-50 text-sky-700",
  REJECTED: "border-rose-200 bg-rose-50 text-rose-700",
  SCHEDULED: "border-cyan-200 bg-cyan-50 text-cyan-700",
  COLLECTED: "border-violet-200 bg-violet-50 text-violet-700",
  AWAITING_PAYMENT: "border-amber-200 bg-amber-50 text-amber-800",
  PAID: "border-emerald-200 bg-emerald-50 text-emerald-700",
  COMPLETED: "border-green-200 bg-green-50 text-green-800",
  CANCELLED: "border-zinc-200 bg-zinc-100 text-zinc-700",
} as const;

const paymentStyles = {
  UNPAID: "border-slate-200 bg-slate-100 text-slate-700",
  PENDING: "border-amber-200 bg-amber-50 text-amber-800",
  PAID: "border-emerald-200 bg-emerald-50 text-emerald-700",
  FAILED: "border-rose-200 bg-rose-50 text-rose-700",
  CANCELLED: "border-zinc-200 bg-zinc-100 text-zinc-700",
} as const;

function label(status: string) {
  return status[0] + status.slice(1).toLowerCase().replaceAll("_", " ");
}

export function StatusBadge({ status }: { status: keyof typeof requestStyles }) {
  return <Badge variant="outline" className={cn("px-2.5 py-1 font-semibold", requestStyles[status])}>{label(status)}</Badge>;
}

export function PaymentBadge({ status }: { status: keyof typeof paymentStyles }) {
  return <Badge variant="outline" className={cn("px-2.5 py-1 font-semibold", paymentStyles[status])}>{label(status)}</Badge>;
}
