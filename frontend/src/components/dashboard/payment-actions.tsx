"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { notificationStore } from "@/lib/notification-store";
import { LoadingButton } from "@/components/shared/loading-button";
import { ErrorMessage } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";

export interface PaymentRecord {
  canRetry?: boolean;
  id: string;
  requestId: string;
  requestNumber: string;
  amount: number;
  currency: string;
  date: string;
  status: "PENDING" | "PAID" | "FAILED" | "UNPAID";
  method: string | null;
  outcome: string | null;
  transactionId: string | null;
}
export const bdt = (amount: number) =>
  new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" }).format(amount);
export async function paymentApi<T>(path: string, body?: object, signal?: AbortSignal): Promise<T> {
  const response = await apiFetch("/api/payments/" + path, {
    method: body ? "POST" : "GET",
    cache: "no-store",
    signal,
    ...(body && { body: JSON.stringify(body) }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message || "Payment service is unavailable.");
  return result;
}
export function refreshPayments() {
  window.dispatchEvent(new Event("ecobin-payment"));
  void notificationStore.refresh();
}

export function PayButton({ requestId, label = "Pay now" }: { requestId: string; label?: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const starting = useRef(false);
  async function start() {
    if (starting.current) return;
    starting.current = true;
    setBusy(true);
    setMessage("");
    try {
      const { url, payment } = await paymentApi<{ url: string | null; payment: PaymentRecord }>("initiate", {
        requestId,
      });
      if (url) {
        window.location.href = url;
        return;
      }
      refreshPayments();
      setMessage(
        payment.status === "PAID"
          ? "Payment already verified."
          : "Checkout is pending. Check payment history.",
      );
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Checkout failed.");
    }
    starting.current = false;
    setBusy(false);
  }
  return (
    <div className="space-y-2">
      <LoadingButton type="button" loading={busy} onClick={start} className="min-h-11 rounded-xl">
        {label}
      </LoadingButton>
      {message && (
        <p role="status" className="text-sm text-muted-foreground">
          {message}{" "}
          <Link className="font-medium text-primary underline-offset-4 hover:underline" href="/dashboard/payments">
            Payment history
          </Link>
        </p>
      )}
    </div>
  );
}

export function PaymentReturn({ cancel = false }: { cancel?: boolean }) {
  const [payment, setPayment] = useState<PaymentRecord>();
  const [error, setError] = useState("");
  const [revision, recheck] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams(window.location.search);
    const attempt = new URLSearchParams(window.location.hash.slice(1)).get("attempt");
    const body = cancel
      ? { requestId: query.get("requestId"), ...(attempt && { attemptId: attempt }) }
      : { sessionId: query.get("session_id") };
    paymentApi<{ payment: PaymentRecord }>(cancel ? "cancel" : "verify", body, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setPayment(result.payment);
          refreshPayments();
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setError(e instanceof Error ? e.message : "Could not confirm checkout.");
      });
    return () => controller.abort();
  }, [cancel, revision]);
  const title = {
    PAID: "Payment verified",
    PENDING: "Payment pending",
    FAILED: "Payment failed",
    UNPAID: "Checkout cancelled or expired",
  };
  return (
    <section className="max-w-xl space-y-5 rounded-2xl border border-border/80 bg-card p-6 shadow-sm shadow-black/[0.02] sm:p-8">
      <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">Payment status</p>
      <h1 aria-live="polite" className="font-heading text-section font-bold tracking-tight text-heading">
        {payment
          ? title[payment.status]
          : error
            ? "Checkout confirmation unavailable"
            : "Verifying checkout..."}
      </h1>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {payment && (
        <div className="rounded-xl border border-border/70 bg-muted/20 p-4">
          <p className="font-medium text-heading">{payment.requestNumber}</p>
          <p className="mt-1 text-sm text-muted-foreground">{bdt(payment.amount)}</p>
        </div>
      )}
      {payment?.status === "PENDING" && <p className="text-sm leading-7 text-muted-foreground">Your payment is still being confirmed. You can check again in a moment.</p>}
      <div className="flex flex-wrap gap-3">
        {(error || payment?.status === "PENDING") && (
          <Button variant="outline" className="rounded-xl" onClick={() => { setError(""); setPayment(undefined); recheck((n) => n + 1); }}>
            Check again
          </Button>
        )}
        {payment && ["UNPAID", "FAILED"].includes(payment.status) && (
          <PayButton requestId={payment.requestId} label="Retry payment" />
        )}
      </div>
      <nav className="flex flex-wrap gap-4 text-sm">
        {payment && <Link className="font-medium text-primary underline-offset-4 hover:underline" href={"/dashboard/requests/" + payment.requestId}>View request</Link>}
        <Link className="font-medium text-primary underline-offset-4 hover:underline" href="/dashboard/payments">Payment history</Link>
      </nav>
    </section>
  );
}
