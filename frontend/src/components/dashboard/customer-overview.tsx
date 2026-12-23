"use client";

import Link from "next/link";
import { useEffect, useState, type ComponentProps } from "react";
import { ArrowRight, CircleDollarSign } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { bdt } from "@/components/dashboard/payment-actions";
import { PaymentBadge, StatusBadge } from "@/components/shared/status-badge";
import { EmptyState, ErrorMessage } from "@/components/shared/feedback";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/shared/stat-card";
import { buttonVariants } from "@/components/ui/button";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";

type Status = ComponentProps<typeof StatusBadge>["status"];
type PaymentStatus = ComponentProps<typeof PaymentBadge>["status"];

interface Overview {
  totals: { totalRequests: number; requested: number; scheduled: number; completed: number; collectedKg: number; totalPaid: number };
  recentRequests: { _id: string; requestNumber: string; createdAt: string; status: Status; paymentStatus: PaymentStatus; estimatedFee: number; finalFee?: number; items: { categoryName: string }[] }[];
  statusOverview: { status: Status; count: number }[];
  reminders: { _id: string; requestNumber: string; finalFee?: number; updatedAt: string }[];
}

const statusColors: Record<string, string> = {
  REQUESTED: "#64748b",
  APPROVED: "#0ea5e9",
  SCHEDULED: "#06b6d4",
  COLLECTED: "#8b5cf6",
  AWAITING_PAYMENT: "#f59e0b",
  PAID: "#10b981",
  COMPLETED: "#15803d",
  REJECTED: "#ef4444",
  CANCELLED: "#71717a",
};

function money(amount?: number) {
  return amount === undefined ? "Pending" : bdt(amount);
}

export function CustomerOverview() {
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<Overview>();
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const res = await apiFetch("/api/dashboard/customer", { signal: controller.signal, cache: "no-store" });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error?.message || "Could not load dashboard.");
        if (!controller.signal.aborted) {
          setData(body);
          setError("");
        }
      } catch (e) {
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Could not load dashboard.");
      }
    }
    void load();
    return () => controller.abort();
  }, [revision]);

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:flex-row sm:items-end sm:justify-between sm:p-6">
        <header className="space-y-2">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">Customer workspace</p>
          <h1 className="font-heading text-page font-bold tracking-tight text-heading">Overview</h1>
          <p className="max-w-3xl text-sm leading-7 text-muted-foreground sm:text-base">Track your pickup requests, collection progress, and payments in one place.</p>
        </header>
        <Link className={cn(buttonVariants(), "min-h-11 rounded-xl px-5 shadow-sm shadow-primary/15")} href="/dashboard/request-pickup">
          Request pickup <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>

      {error ? (
        <ErrorMessage onRetry={() => setRevision((n) => n + 1)}>{error}</ErrorMessage>
      ) : !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Loading dashboard" role="status">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard label="Total requests" value={data.totals.totalRequests} description="All pickup requests you have created" />
            <StatCard label="Requested" value={data.totals.requested} description="Waiting for admin review" />
            <StatCard label="Scheduled" value={data.totals.scheduled} description="Pickup date confirmed" />
            <StatCard label="Completed" value={data.totals.completed} description="Collection and processing finished" />
            <StatCard label="Waste collected" value={`${data.totals.collectedKg} kg`} description="Actual weight from collected pickups" />
            <StatCard label="Total paid" value={bdt(data.totals.totalPaid)} description="Verified successful payments" />
          </div>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
            <section className="space-y-4 rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-heading text-xl font-semibold text-heading">Status overview</h2>
                  <p className="mt-1 text-sm text-muted-foreground">How your requests are distributed by current status.</p>
                </div>
                <span className="rounded-full bg-muted px-3 py-1 text-sm font-medium text-muted-foreground">{data.totals.totalRequests} total</span>
              </div>
              {data.statusOverview.length === 0 ? (
                <EmptyState title="No requests yet" description="Your request status distribution will appear here after your first pickup request." action={<Link className={buttonVariants()} href="/dashboard/request-pickup">Request pickup</Link>} />
              ) : (
                <div className="grid gap-4 lg:grid-cols-[minmax(0,16rem)_1fr] lg:items-center">
                  <div className="h-64 min-w-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={data.statusOverview} dataKey="count" nameKey="status" innerRadius={62} outerRadius={92} paddingAngle={3} stroke="transparent">
                          {data.statusOverview.map((entry) => <Cell key={entry.status} fill={statusColors[entry.status] ?? "#64748b"} />)}
                        </Pie>
                        <Tooltip formatter={(value, name) => [value ?? 0, String(name ?? "").replaceAll("_", " ")]} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {data.statusOverview.map((row) => (
                      <li key={row.status} className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-muted/20 px-3 py-2.5 text-sm">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="inline-block size-2.5 shrink-0 rounded-full" style={{ backgroundColor: statusColors[row.status] ?? "#64748b" }} />
                          <span className="truncate text-muted-foreground">{row.status.replaceAll("_", " ")}</span>
                        </span>
                        <span className="font-semibold text-heading tabular-nums">{row.count}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            <section className="space-y-4 rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-heading text-xl font-semibold text-heading">Payment reminders</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Requests that need your payment action.</p>
                </div>
                <Link className="text-sm font-medium text-primary underline-offset-4 hover:underline" href="/dashboard/payments">Payment history</Link>
              </div>
              {data.reminders.length === 0 ? (
                <EmptyState title="No payment due" description="Requests that need payment will appear here when a final fee is ready." />
              ) : (
                <ul className="space-y-3">
                  {data.reminders.map((item) => (
                    <li key={item._id} className="flex flex-col gap-3 rounded-xl border border-amber-200/80 bg-amber-50/40 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 text-amber-800">
                          <CircleDollarSign aria-hidden="true" className="size-4" />
                          <p className="text-sm font-medium">Payment needed</p>
                        </div>
                        <Link className="block truncate font-semibold text-heading underline-offset-4 hover:underline" href={`/dashboard/requests/${item._id}`}>{item.requestNumber}</Link>
                        <p className="text-sm text-muted-foreground">Final fee {money(item.finalFee)}</p>
                      </div>
                      <Link className={cn(buttonVariants({ size: "sm" }), "rounded-xl")} href={`/dashboard/requests/${item._id}`}>Pay now</Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="space-y-4 rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-heading text-xl font-semibold text-heading">Recent requests</h2>
                <p className="mt-1 text-sm text-muted-foreground">Your latest pickup activity and current statuses.</p>
              </div>
              <Link className="text-sm font-medium text-primary underline-offset-4 hover:underline" href="/dashboard/requests">View all requests</Link>
            </div>
            {data.recentRequests.length === 0 ? (
              <EmptyState title="No requests yet" description="Create your first pickup request to start tracking collections." action={<Link className={buttonVariants()} href="/dashboard/request-pickup">Request pickup</Link>} />
            ) : (
              <div className="space-y-3">
                {data.recentRequests.map((r) => (
                  <article key={r._id} className="grid gap-4 rounded-xl border border-border/70 bg-white p-4 transition-colors hover:bg-muted/10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] lg:items-center">
                    <div className="min-w-0 space-y-1.5">
                      <Link className="inline-flex items-center gap-2 font-semibold text-heading underline-offset-4 hover:underline" href={`/dashboard/requests/${r._id}`}>{r.requestNumber}</Link>
                      <p className="text-sm text-muted-foreground">{new Date(r.createdAt).toLocaleString()}</p>
                      <p className="truncate text-sm text-muted-foreground">{r.items.map((i) => i.categoryName).join(", ") || "No items"}</p>
                    </div>
                    <div className="flex flex-wrap gap-2"><StatusBadge status={r.status} /><PaymentBadge status={r.paymentStatus} /></div>
                    <div className="flex items-center justify-between gap-4 lg:justify-end">
                      <div className="text-sm">
                        <p className="text-muted-foreground">Final fee</p>
                        <p className="font-semibold text-heading">{money(r.finalFee)}</p>
                      </div>
                      <Link className={cn(buttonVariants({ variant: "outline", size: "sm" }), "rounded-xl")} href={`/dashboard/requests/${r._id}`}>Details</Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </section>
  );
}

