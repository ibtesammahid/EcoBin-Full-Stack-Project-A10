"use client";

import { useListQuery, ListControls, ListPages } from "@/components/shared/list-controls";

import Link from "next/link";
import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/shared/stat-card";
import { PaymentBadge } from "@/components/shared/status-badge";
import { EmptyState, ErrorMessage } from "@/components/shared/feedback";
import { notificationStore } from "@/lib/notification-store";
import { bdt, PayButton, paymentApi, type PaymentRecord } from "./payment-actions";

type History = { payments: PaymentRecord[]; total: number; totalPaid: number; pageSize: number };
function usePaymentRead<T>(path: string): { data?: T; error?: string; retry: () => void } {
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
  return { ...(result?.key === key ? result : {}), retry: () => refresh((n) => n + 1) };
}

function PaymentDetails({ id }: { id: string }) {
  const { data, error, retry } = usePaymentRead<{ payment: PaymentRecord }>(id);
  if (error) return <ErrorMessage onRetry={retry}>{error}</ErrorMessage>;
  if (!data) return <div className="space-y-3">{Array.from({length:4}).map((_,i)=><Skeleton key={i} className="h-5 w-full" />)}</div>;
  const p = data.payment;
  return (
    <div className="space-y-4">
      <PaymentBadge status={p.status} />
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div className="rounded-xl border border-border/70 bg-muted/20 p-3"><dt className="text-muted-foreground">Request</dt><dd className="mt-1 font-medium text-heading">{p.requestNumber}</dd></div>
        <div className="rounded-xl border border-border/70 bg-muted/20 p-3"><dt className="text-muted-foreground">Amount</dt><dd className="mt-1 font-semibold text-heading">{bdt(p.amount)}</dd></div>
        <div className="rounded-xl border border-border/70 bg-muted/20 p-3"><dt className="text-muted-foreground">Date</dt><dd className="mt-1 font-medium text-heading">{new Date(p.date).toLocaleString()}</dd></div>
        <div className="rounded-xl border border-border/70 bg-muted/20 p-3"><dt className="text-muted-foreground">Method</dt><dd className="mt-1 font-medium text-heading">{p.method ?? "Pending"}</dd></div>
      </dl>
      <div className="space-y-2 text-sm">
        <p className="text-muted-foreground">Transaction ID: <span className="break-all font-medium text-heading">{p.transactionId ?? "Pending verification"}</span></p>
        <p className="text-muted-foreground">Outcome: <span className="font-medium text-heading">{p.outcome ?? "Pending"}</span></p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link className="inline-flex min-h-10 items-center rounded-xl border border-input bg-white px-4 text-sm font-medium hover:bg-muted" href={"/dashboard/requests/" + p.requestId}>View request</Link>
        {p.canRetry && <PayButton requestId={p.requestId} label={p.status === "PENDING" ? "Resume checkout" : "Retry payment"} />}
      </div>
    </div>
  );
}

export function PaymentHistory({ overview = false }: { overview?: boolean }) {
  const list = useListQuery("newest");
  const [id, select] = useState("");
  const params = overview ? "limit=1" : list.params;
  const { data, error, retry } = usePaymentRead<History>("my?" + params);
  return (
    <section className="space-y-5">
      <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">Customer workspace</p>
        <h1 className="mt-2 font-heading text-page font-bold tracking-tight text-heading">{overview ? "Customer dashboard" : "Payment history"}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-7 text-muted-foreground sm:text-base">Review checkout attempts, confirmed payments, and amounts due for your pickup requests.</p>
      </div>

      {data ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"><StatCard label="Total amount paid" value={bdt(data.totalPaid)} description="Verified successful payments" /><StatCard label="Payment records" value={data.total} description="Checkout attempts and payment records" /></div> : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"><Skeleton className="h-32 rounded-2xl" /><Skeleton className="h-32 rounded-2xl" /></div>}

      {overview ? (
        <Link className="inline-flex text-sm font-medium text-primary underline-offset-4 hover:underline" href="/dashboard/payments">View payment history</Link>
      ) : (
        <ListControls list={list} label="Request number or transaction ID" statuses={["PAID", "PENDING", "UNPAID", "FAILED"]} />
      )}

      {error ? (
        <ErrorMessage onRetry={retry}>{error}</ErrorMessage>
      ) : !data ? (
        <div className="grid gap-3 md:grid-cols-2" aria-label="Loading payments" role="status">{Array.from({length:4}).map((_,i)=><Skeleton key={i} className="h-40 rounded-2xl" />)}</div>
      ) : (
        !overview && (
          <>
            {!data.payments.length ? (
              <EmptyState title="No matching payments" description="Checkout attempts appear here when you start a payment. Try clearing filters if you expected to see a record." />
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {data.payments.map((p) => (
                  <article key={p.id} className="space-y-4 rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02]">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="font-heading text-lg font-semibold text-heading">{p.requestNumber}</h2>
                        <p className="mt-1 text-sm text-muted-foreground">{new Date(p.date).toLocaleString()}</p>
                      </div>
                      <PaymentBadge status={p.status} />
                    </div>
                    <div className="grid gap-3 text-sm sm:grid-cols-2">
                      <div><p className="text-muted-foreground">Amount</p><p className="mt-1 font-semibold text-heading">{bdt(p.amount)}</p></div>
                      <div><p className="text-muted-foreground">Transaction</p><p className="mt-1 break-all font-medium text-heading">{p.transactionId ?? p.outcome ?? "Awaiting confirmation"}</p></div>
                    </div>
                    <Button variant="outline" className="rounded-xl" onClick={() => select(p.id)}>Payment details</Button>
                  </article>
                ))}
              </div>
            )}
            <ListPages page={list.page} totalPages={Math.ceil(data.total / data.pageSize)} />
          </>
        )
      )}
      <Dialog open={!!id} onOpenChange={(open) => { if (!open) select(""); }}>
        <DialogContent className="rounded-2xl sm:max-w-lg">
          <DialogTitle className="font-heading text-xl text-heading">Payment details</DialogTitle>
          {id && <PaymentDetails id={id} />}
        </DialogContent>
      </Dialog>
    </section>
  );
}
