"use client";

import Link from "next/link";
import { useEffect, useState, type ComponentProps } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { bdt } from "@/components/dashboard/payment-actions";
import { PaymentBadge, StatusBadge } from "@/components/shared/status-badge";
import { EmptyState, ErrorMessage } from "@/components/shared/feedback";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/shared/stat-card";
import { buttonVariants } from "@/components/ui/button";
import { apiFetch } from "@/lib/api-client";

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
  APPROVED: "#2563eb",
  SCHEDULED: "#0891b2",
  COLLECTED: "#7c3aed",
  AWAITING_PAYMENT: "#d97706",
  PAID: "#16a34a",
  COMPLETED: "#15803d",
  REJECTED: "#dc2626",
  CANCELLED: "#6b7280",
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
      <div className="flex flex-wrap items-start justify-between gap-4">
        <header className="space-y-2">
          <p className="text-sm font-semibold uppercase tracking-wide text-primary">Customer workspace</p>
          <h1 className="text-page font-bold tracking-tight text-heading">Overview</h1>
          <p className="max-w-3xl text-muted-foreground">Track your pickup requests, collection progress, and payments.</p>
        </header>
        <Link className={buttonVariants()} href="/dashboard/request-pickup">Request pickup</Link>
      </div>

      {error ? (
        <ErrorMessage>{error} <button className="underline" onClick={() => setRevision((n) => n + 1)}>Try again</button></ErrorMessage>
      ) : !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Loading dashboard">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard label="Total requests" value={data.totals.totalRequests} />
            <StatCard label="Requested" value={data.totals.requested} description="Waiting for admin review" />
            <StatCard label="Scheduled" value={data.totals.scheduled} description="Pickup date confirmed" />
            <StatCard label="Completed" value={data.totals.completed} description="Collection and processing finished" />
            <StatCard label="Waste collected" value={`${data.totals.collectedKg} kg`} description="Actual weight from collected pickups" />
            <StatCard label="Total paid" value={bdt(data.totals.totalPaid)} description="Verified successful payments" />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="space-y-3 rounded-2xl border bg-card p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl font-semibold">Status overview</h2>
                <span className="text-sm text-muted-foreground">{data.totals.totalRequests} total</span>
              </div>
              {data.statusOverview.length === 0 ? (
                <EmptyState title="No requests yet" description="Your request status distribution will appear here after your first pickup request." />
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={data.statusOverview} dataKey="count" nameKey="status" innerRadius={65} outerRadius={100} paddingAngle={2}>
                        {data.statusOverview.map((entry) => <Cell key={entry.status} fill={statusColors[entry.status] ?? "#64748b"} />)}
                      </Pie>
                      <Tooltip formatter={(value, name) => [value ?? 0, String(name ?? "").replaceAll("_", " ")]} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
              {data.statusOverview.length > 0 && (
                <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
                  {data.statusOverview.map((row) => (
                    <li key={row.status} className="flex items-center gap-2">
                      <span className="inline-block size-2.5 rounded-full" style={{ backgroundColor: statusColors[row.status] ?? "#64748b" }} />
                      <span>{row.status.replaceAll("_", " ")}: {row.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="space-y-3 rounded-2xl border bg-card p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl font-semibold">Payment reminders</h2>
                <Link className="text-sm underline" href="/dashboard/payments">Payment history</Link>
              </div>
              {data.reminders.length === 0 ? (
                <EmptyState title="No payment due" description="Requests that need payment will appear here." />
              ) : (
                <ul className="space-y-3">
                  {data.reminders.map((item) => (
                    <li key={item._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3">
                      <div>
                        <Link className="font-medium underline" href={`/dashboard/requests/${item._id}`}>{item.requestNumber}</Link>
                        <p className="text-sm text-muted-foreground">Final fee {money(item.finalFee)}</p>
                      </div>
                      <Link className={buttonVariants({ size: "sm" })} href={`/dashboard/requests/${item._id}`}>Pay now</Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="space-y-3 rounded-2xl border bg-card p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-semibold">Recent requests</h2>
              <Link className="text-sm underline" href="/dashboard/requests">View all requests</Link>
            </div>
            {data.recentRequests.length === 0 ? (
              <EmptyState title="No requests yet" description="Create your first pickup request to start tracking collections." action={<Link className={buttonVariants()} href="/dashboard/request-pickup">Request pickup</Link>} />
            ) : (
              <div className="space-y-3">
                {data.recentRequests.map((r) => (
                  <article key={r._id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border p-4">
                    <div className="space-y-1">
                      <Link className="font-semibold underline" href={`/dashboard/requests/${r._id}`}>{r.requestNumber}</Link>
                      <p className="text-sm text-muted-foreground">{new Date(r.createdAt).toLocaleString()} · {r.items.map((i) => i.categoryName).join(", ") || "No items"}</p>
                      <div className="flex flex-wrap gap-2"><StatusBadge status={r.status} /><PaymentBadge status={r.paymentStatus} /></div>
                    </div>
                    <p className="text-sm font-medium">Final {money(r.finalFee)}</p>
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
