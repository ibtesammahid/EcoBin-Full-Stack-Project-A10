"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { EmptyState, ErrorMessage } from "@/components/shared/feedback";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/shared/stat-card";
import { buttonVariants } from "@/components/ui/button";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";

interface Overview {
  totals: { assignedTotal: number; newApproved: number; scheduled: number; collectedCount: number; completed: number };
  collectionsOverTime: { date: string; count: number }[];
  categoryShare: { name: string; kg: number }[];
  weightTrend: { date: string; kg: number }[];
  upcomingPickups: { _id: string; requestNumber: string; address: string; areaName: string; confirmedDate: string; timeSlot: string }[];
  newAssignments: { _id: string; requestNumber: string; createdAt: string; areaName: string; preferredDate: string; preferredTimeSlot: string }[];
  pendingRecycling: { _id: string; requestNumber: string; paidAt: string; pendingItems: number }[];
}

const colors = ["#0f766e", "#2563eb", "#d97706", "#7c3aed", "#dc2626", "#0891b2", "#64748b"];

function formatDate(value: string) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString();
}

export function OperatorOverview() {
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<Overview>();
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const res = await apiFetch("/api/dashboard/operator", { signal: controller.signal, cache: "no-store" });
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
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">Operator workspace</p>
          <h1 className="font-heading text-page font-bold tracking-tight text-heading">Overview</h1>
          <p className="max-w-3xl text-sm leading-7 text-muted-foreground sm:text-base">Track assigned pickups, collection progress, and recycling work.</p>
        </header>
        <Link className={cn(buttonVariants(), "min-h-11 rounded-xl px-5")} href="/operator/requests">View assigned requests <ArrowRight aria-hidden="true" className="size-4" /></Link>
      </div>

      {error ? (
        <ErrorMessage onRetry={() => setRevision((n) => n + 1)}>{error}</ErrorMessage>
      ) : !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5" aria-label="Loading dashboard" role="status">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard label="Assigned requests" value={data.totals.assignedTotal} description="All requests currently assigned to you" />
            <StatCard label="New assignments" value={data.totals.newApproved} description="Approved and waiting for scheduling" />
            <StatCard label="Scheduled" value={data.totals.scheduled} description="Pickup confirmed" />
            <StatCard label="Collected" value={data.totals.collectedCount} description="Collected through completed stages" />
            <StatCard label="Completed" value={data.totals.completed} description="Fully processed requests" />
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <section className="space-y-4 rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6">
              <div>
                <h2 className="font-heading text-xl font-semibold text-heading">Collections over time</h2>
                <p className="mt-1 text-sm text-muted-foreground">Collected requests by collection date (includes later stages).</p>
              </div>
              {data.collectionsOverTime.length === 0 ? <EmptyState title="No collections yet" description="Collection counts will appear after you collect assigned pickups." /> : (
                <div className="h-72 min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.collectionsOverTime} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                      <XAxis dataKey="date" tickFormatter={formatDate} tickLine={false} axisLine={false} fontSize={12} />
                      <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} />
                      <Tooltip labelFormatter={(label) => formatDate(String(label))} />
                      <Bar dataKey="count" name="Collections" fill="#0f766e" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="space-y-4 rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6">
              <div>
                <h2 className="font-heading text-xl font-semibold text-heading">Category share (actual kg)</h2>
                <p className="mt-1 text-sm text-muted-foreground">Collected actual weight by category across collected and later-stage requests.</p>
              </div>
              {data.categoryShare.length === 0 ? <EmptyState title="No collected weight yet" description="Category share appears after actual weights are recorded." /> : (
                <div className="grid gap-4 lg:grid-cols-[minmax(0,16rem)_1fr] lg:items-center">
                  <div className="h-64 min-w-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={data.categoryShare} dataKey="kg" nameKey="name" innerRadius={58} outerRadius={90} paddingAngle={3} stroke="transparent">
                          {data.categoryShare.map((entry, index) => <Cell key={entry.name} fill={colors[index % colors.length]} />)}
                        </Pie>
                        <Tooltip formatter={(value) => [`${value ?? 0} kg`, "Actual weight"]} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="space-y-2">
                    {data.categoryShare.map((entry, index) => (
                      <li key={entry.name} className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-muted/20 px-3 py-2 text-sm">
                        <span className="flex min-w-0 items-center gap-2"><span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: colors[index % colors.length] }} /><span className="truncate text-muted-foreground">{entry.name}</span></span>
                        <span className="font-semibold tabular-nums text-heading">{entry.kg} kg</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          </div>

          <section className="space-y-4 rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6">
            <div>
              <h2 className="font-heading text-xl font-semibold text-heading">Collected weight trend</h2>
              <p className="mt-1 text-sm text-muted-foreground">Total actual collected weight (kg) by collection date.</p>
            </div>
            {data.weightTrend.length === 0 ? <EmptyState title="No weight data yet" description="Weight trends appear after collections with actual weights." /> : (
              <div className="h-72 min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.weightTrend} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="date" tickFormatter={formatDate} tickLine={false} axisLine={false} fontSize={12} />
                    <YAxis tickLine={false} axisLine={false} fontSize={12} />
                    <Tooltip labelFormatter={(label) => formatDate(String(label))} formatter={(value) => [`${value ?? 0} kg`, "Collected weight"]} />
                    <Line type="monotone" dataKey="kg" name="Collected kg" stroke="#2563eb" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          <div className="grid gap-6 lg:grid-cols-3">
            <section className="space-y-4 rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02]">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-heading text-xl font-semibold text-heading">Upcoming pickups</h2>
                <Link className="text-sm font-medium text-primary underline-offset-4 hover:underline" href="/operator/requests">All requests</Link>
              </div>
              {data.upcomingPickups.length === 0 ? <EmptyState title="No upcoming pickups" description="Scheduled pickups assigned to you will appear here." /> : (
                <ul className="space-y-3">
                  {data.upcomingPickups.map((r) => (
                    <li key={r._id} className="rounded-xl border border-border/70 bg-muted/10 p-4 text-sm">
                      <Link className="font-semibold text-heading underline-offset-4 hover:underline" href={`/operator/requests/${r._id}`}>{r.requestNumber}</Link>
                      <p className="mt-1 font-medium text-foreground">{r.confirmedDate} · {r.timeSlot}</p>
                      <p className="mt-1 text-muted-foreground">{r.areaName}{r.address ? ` - ${r.address}` : ""}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="space-y-4 rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02]">
              <h2 className="font-heading text-xl font-semibold text-heading">New assignments</h2>
              {data.newAssignments.length === 0 ? <EmptyState title="No new assignments" description="Approved requests waiting for your schedule will appear here." /> : (
                <ul className="space-y-3">
                  {data.newAssignments.map((r) => (
                    <li key={r._id} className="rounded-xl border border-border/70 bg-muted/10 p-4 text-sm">
                      <Link className="font-semibold text-heading underline-offset-4 hover:underline" href={`/operator/requests/${r._id}`}>{r.requestNumber}</Link>
                      <p className="mt-1 text-muted-foreground">{r.areaName}</p>
                      <p className="mt-1 text-muted-foreground">Preferred: {r.preferredDate} {r.preferredTimeSlot}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="space-y-4 rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02]">
              <h2 className="font-heading text-xl font-semibold text-heading">Pending recycling</h2>
              {data.pendingRecycling.length === 0 ? <EmptyState title="No pending recycling" description="Paid requests with items left to process will appear here." /> : (
                <ul className="space-y-3">
                  {data.pendingRecycling.map((r) => (
                    <li key={r._id} className="rounded-xl border border-border/70 bg-muted/10 p-4 text-sm">
                      <Link className="font-semibold text-heading underline-offset-4 hover:underline" href={`/operator/requests/${r._id}`}>{r.requestNumber}</Link>
                      <p className="mt-1 text-muted-foreground">{r.pendingItems} item(s) pending processing</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </section>
  );
}
