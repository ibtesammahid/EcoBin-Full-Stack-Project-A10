"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { EmptyState, ErrorMessage } from "@/components/shared/feedback";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/shared/stat-card";
import { buttonVariants } from "@/components/ui/button";
import { apiFetch } from "@/lib/api-client";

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
      <div className="flex flex-wrap items-start justify-between gap-4">
        <header className="space-y-2">
          <p className="text-sm font-semibold uppercase tracking-wide text-primary">Operator workspace</p>
          <h1 className="text-page font-bold tracking-tight text-heading">Overview</h1>
          <p className="max-w-3xl text-muted-foreground">Track assigned pickups, collection progress, and recycling work.</p>
        </header>
        <Link className={buttonVariants()} href="/operator/requests">View assigned requests</Link>
      </div>

      {error ? (
        <ErrorMessage>{error} <button className="underline" onClick={() => setRevision((n) => n + 1)}>Try again</button></ErrorMessage>
      ) : !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5" aria-label="Loading dashboard">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard label="Assigned requests" value={data.totals.assignedTotal} description="All requests currently assigned to you" />
            <StatCard label="New assignments" value={data.totals.newApproved} description="Approved and waiting for scheduling (included in assigned total)" />
            <StatCard label="Scheduled" value={data.totals.scheduled} description="Pickup confirmed (included in assigned total)" />
            <StatCard label="Collected" value={data.totals.collectedCount} description="Collected through completed stages (includes completed)" />
            <StatCard label="Completed" value={data.totals.completed} description="Fully processed (also counted as collected)" />
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <section className="space-y-3 rounded-2xl border bg-card p-5">
              <h2 className="text-xl font-semibold">Collections over time</h2>
              <p className="text-sm text-muted-foreground">Count of collected requests by collection date (includes later stages).</p>
              {data.collectionsOverTime.length === 0 ? <EmptyState title="No collections yet" description="Collection counts will appear after you collect assigned pickups." /> : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.collectionsOverTime}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" tickFormatter={formatDate} />
                      <YAxis allowDecimals={false} />
                      <Tooltip labelFormatter={(label) => formatDate(String(label))} />
                      <Bar dataKey="count" name="Collections" fill="#0f766e" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="space-y-3 rounded-2xl border bg-card p-5">
              <h2 className="text-xl font-semibold">Category share (actual kg)</h2>
              <p className="text-sm text-muted-foreground">Collected actual weight by category across collected/later-stage requests.</p>
              {data.categoryShare.length === 0 ? <EmptyState title="No collected weight yet" description="Category share appears after actual weights are recorded." /> : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={data.categoryShare} dataKey="kg" nameKey="name" outerRadius={100} label={(entry) => entry.name}>
                        {data.categoryShare.map((entry, index) => <Cell key={entry.name} fill={colors[index % colors.length]} />)}
                      </Pie>
                      <Tooltip formatter={(value) => [`${value ?? 0} kg`, "Actual weight"]} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
          </div>

          <section className="space-y-3 rounded-2xl border bg-card p-5">
            <h2 className="text-xl font-semibold">Collected weight trend</h2>
            <p className="text-sm text-muted-foreground">Total actual collected weight (kg) by collection date.</p>
            {data.weightTrend.length === 0 ? <EmptyState title="No weight data yet" description="Weight trends appear after collections with actual weights." /> : (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.weightTrend}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" tickFormatter={formatDate} />
                    <YAxis />
                    <Tooltip labelFormatter={(label) => formatDate(String(label))} formatter={(value) => [`${value ?? 0} kg`, "Collected weight"]} />
                    <Line type="monotone" dataKey="kg" name="Collected kg" stroke="#2563eb" strokeWidth={2} dot />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          <div className="grid gap-6 lg:grid-cols-3">
            <section className="space-y-3 rounded-2xl border bg-card p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl font-semibold">Upcoming pickups</h2>
                <Link className="text-sm underline" href="/operator/requests">All requests</Link>
              </div>
              {data.upcomingPickups.length === 0 ? <EmptyState title="No upcoming pickups" description="Scheduled pickups assigned to you will appear here." /> : (
                <ul className="space-y-3">
                  {data.upcomingPickups.map((r) => (
                    <li key={r._id} className="rounded-xl border p-3 text-sm">
                      <Link className="font-medium underline" href={`/operator/requests/${r._id}`}>{r.requestNumber}</Link>
                      <p>{r.confirmedDate} · {r.timeSlot}</p>
                      <p className="text-muted-foreground">{r.areaName}{r.address ? ` — ${r.address}` : ""}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="space-y-3 rounded-2xl border bg-card p-5">
              <h2 className="text-xl font-semibold">New assignments</h2>
              {data.newAssignments.length === 0 ? <EmptyState title="No new assignments" description="Approved requests waiting for your schedule will appear here." /> : (
                <ul className="space-y-3">
                  {data.newAssignments.map((r) => (
                    <li key={r._id} className="rounded-xl border p-3 text-sm">
                      <Link className="font-medium underline" href={`/operator/requests/${r._id}`}>{r.requestNumber}</Link>
                      <p className="text-muted-foreground">{r.areaName} · Preferred {r.preferredDate} {r.preferredTimeSlot}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="space-y-3 rounded-2xl border bg-card p-5">
              <h2 className="text-xl font-semibold">Pending recycling</h2>
              {data.pendingRecycling.length === 0 ? <EmptyState title="No pending recycling" description="Paid requests with items left to process will appear here." /> : (
                <ul className="space-y-3">
                  {data.pendingRecycling.map((r) => (
                    <li key={r._id} className="rounded-xl border p-3 text-sm">
                      <Link className="font-medium underline" href={`/operator/requests/${r._id}`}>{r.requestNumber}</Link>
                      <p className="text-muted-foreground">{r.pendingItems} item(s) pending processing</p>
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
