"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { StatCard } from "@/components/shared/stat-card";
import { PaymentBadge } from "@/components/shared/status-badge";
import { EmptyState, ErrorMessage } from "@/components/shared/feedback";
import { notificationStore } from "@/lib/notification-store";
import { bdt, PayButton, paymentApi, type PaymentRecord } from "./payment-actions";

type History = { payments: PaymentRecord[]; total: number; totalPaid: number; pageSize: number };
function usePaymentRead<T>(path: string): { data?: T; error?: string } {
  const [revision, refresh] = useState(0);
  const key = path + "#" + revision;
  const [result, setResult] = useState<{ key: string; data?: T; error?: string }>();
  useEffect(() => {
    const reload = () => refresh((n) => n + 1);
    window.addEventListener("focus", reload);
    window.addEventListener("ecobin-payment", reload);
    return () => {
      window.removeEventListener("focus", reload);
      window.removeEventListener("ecobin-payment", reload);
    };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    paymentApi<T>(path, undefined, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setResult({ key, data });
          void notificationStore.refresh();
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setResult({ key, error: e instanceof Error ? e.message : "Could not load payments." });
      });
    return () => controller.abort();
  }, [path, key]);
  return result?.key === key ? result : {};
}

function PaymentDetails({ id }: { id: string }) {
  const { data, error } = usePaymentRead<{ payment: PaymentRecord }>(id);
  if (error) return <ErrorMessage>{error}</ErrorMessage>;
  if (!data) return <Skeleton className="h-20" />;
  const p = data.payment;
  return (
    <div className="space-y-3">
      <PaymentBadge status={p.status} />
      <p>
        {p.requestNumber} · {bdt(p.amount)}
      </p>
      <p>{new Date(p.date).toLocaleString()}</p>
      <p className="break-all">Transaction ID: {p.transactionId ?? "Pending verification"}</p>
      <p>
        Method: {p.method ?? "Pending"} · Outcome: {p.outcome ?? "Pending"}
      </p>
      <Link className="underline" href={"/dashboard/requests/" + p.requestId}>
        View request
      </Link>
      {p.canRetry && (
        <PayButton
          requestId={p.requestId}
          label={p.status === "PENDING" ? "Resume checkout" : "Retry payment"}
        />
      )}
    </div>
  );
}

export function PaymentHistory({ overview = false }: { overview?: boolean }) {
  const [input, setInput] = useState("");
  const [q, search] = useState("");
  const [status, filter] = useState("");
  const [page, setPage] = useState(1);
  const [id, select] = useState("");
  const params = new URLSearchParams({
    q,
    page: String(page),
    pageSize: overview ? "1" : "10",
    ...(status && { status }),
  });
  const { data, error } = usePaymentRead<History>("my?" + params);
  return (
    <section className="space-y-5">
      <h1 className="text-page font-bold">{overview ? "Customer dashboard" : "Payment history"}</h1>
      {data && <StatCard label="Total amount paid" value={bdt(data.totalPaid)} />}
      {overview ? (
        <Link className="underline" href="/dashboard/payments">
          View payment history
        </Link>
      ) : (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            search(input.trim());
            setPage(1);
          }}
        >
          <label>
            Request number or transaction ID
            <Input value={input} maxLength={100} onChange={(e) => setInput(e.target.value)} />
          </label>
          <Button type="submit">Search</Button>
          <label>
            Status{" "}
            <select
              value={status}
              onChange={(e) => {
                filter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              {["PAID", "PENDING", "UNPAID", "FAILED"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </form>
      )}
      {error ? (
        <ErrorMessage>{error}</ErrorMessage>
      ) : !data ? (
        <Skeleton aria-label="Loading payments" className="h-24" />
      ) : (
        !overview && (
          <>
            {!data.payments.length && (
              <EmptyState
                title="No matching payments"
                description="Checkout attempts appear here when you start a payment."
              />
            )}
            <div className="grid gap-3 md:grid-cols-2">
              {data.payments.map((p) => (
                <article key={p.id} className="space-y-2 rounded-xl border bg-card p-4">
                  <h2 className="font-semibold">{p.requestNumber}</h2>
                  <PaymentBadge status={p.status} />
                  <p>
                    {bdt(p.amount)} · {new Date(p.date).toLocaleString()}
                  </p>
                  <p className="break-all">{p.transactionId ?? p.outcome ?? "Awaiting confirmation"}</p>
                  <Button variant="outline" onClick={() => select(p.id)}>
                    Payment details
                  </Button>
                </article>
              ))}
            </div>
            <nav aria-label="Payment pages" className="flex items-center gap-3">
              <Button disabled={page === 1} onClick={() => setPage(page - 1)}>
                Previous
              </Button>
              <span>
                Page {page} of {Math.max(1, Math.ceil(data.total / data.pageSize))}
              </span>
              <Button disabled={page * data.pageSize >= data.total} onClick={() => setPage(page + 1)}>
                Next
              </Button>
            </nav>
          </>
        )
      )}
      <Dialog
        open={!!id}
        onOpenChange={(open) => {
          if (!open) select("");
        }}
      >
        <DialogContent>
          <DialogTitle>Payment details</DialogTitle>
          {id && <PaymentDetails id={id} />}
        </DialogContent>
      </Dialog>
    </section>
  );
}
