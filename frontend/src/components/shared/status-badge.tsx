import { Badge } from "@/components/ui/badge";

const requestVariants = {
  REQUESTED: "outline",
  APPROVED: "secondary",
  REJECTED: "destructive",
  SCHEDULED: "secondary",
  COLLECTED: "default",
  AWAITING_PAYMENT: "outline",
  PAID: "default",
  COMPLETED: "default",
  CANCELLED: "outline",
} as const;

const paymentVariants = {
  UNPAID: "outline",
  PENDING: "secondary",
  PAID: "default",
  FAILED: "destructive",
  CANCELLED: "outline",
} as const;

function label(status: string) {
  return status[0] + status.slice(1).toLowerCase().replaceAll("_", " ");
}

export function StatusBadge({ status }: { status: keyof typeof requestVariants }) {
  return <Badge variant={requestVariants[status]}>{label(status)}</Badge>;
}

export function PaymentBadge({ status }: { status: keyof typeof paymentVariants }) {
  return <Badge variant={paymentVariants[status]}>{label(status)}</Badge>;
}
