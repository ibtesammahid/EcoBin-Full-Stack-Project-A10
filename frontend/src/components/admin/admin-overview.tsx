"use client";

import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { bdt } from "@/components/dashboard/payment-actions";
import { EmptyState, ErrorMessage } from "@/components/shared/feedback";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/shared/stat-card";
import { apiFetch } from "@/lib/api-client";

type Totals = { customers: number; operators: number; totalRequests: number; requested: number; scheduled: number; completed: number; collectedKg: number; recycledKg: number; verifiedRevenue: number };
type Analytics = {
  monthlyRequests: { month: string; count: number }[];
  monthlyCollectedKg: { month: string; kg: number }[];
  monthlyRevenue: { month: string; revenue: number }[];
  categoryKg: { name: string; kg: number }[];
  recycledVsNonRecyclable: { name: string; kg: number }[];
  statusBreakdown: { status: string; count: number }[];
  areaTotals: { area: string; requests: number; collectedKg: number }[];
  centerPerformance: { name: string; processedItems: number; recycledKg: number; nonRecyclableKg: number }[];
};

const colors = ["#0f766e", "#2563eb", "#d97706", "#7c3aed", "#dc2626", "#0891b2", "#64748b", "#16a34a", "#be185d"];
const recycledColors = ["#16a34a", "#71717a"];

async function getJson<T>(path: string, signal: AbortSignal): Promise<T> {
  const res = await apiFetch(path, { signal, cache: "no-store" });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error?.message || "Could not load admin dashboard.");
  return body as T;
}

function ChartCard({ title, description, empty, children }: { title: string; description: string; empty: boolean; children: React.ReactNode }) {
  return <section className="space-y-4 rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6">
    <div>
      <h2 className="font-heading text-xl font-semibold text-heading">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
    </div>
    {empty ? <EmptyState title="No data yet" description="This chart will populate when matching records exist." /> : <div className="h-72 min-w-0">{children}</div>}
  </section>;
}

export function AdminOverview() {
  const [totals, setTotals] = useState<Totals>();
  const [analytics, setAnalytics] = useState<Analytics>();
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const [t, a] = await Promise.all([
          getJson<{ totals: Totals }>("/api/dashboard/admin", controller.signal),
          getJson<Analytics>("/api/dashboard/admin/analytics", controller.signal),
        ]);
        if (!controller.signal.aborted) { setTotals(t.totals); setAnalytics(a); setError(""); }
      } catch (e) {
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Could not load admin dashboard.");
      }
    }
    void load();
    return () => controller.abort();
  }, [revision]);

  return <section className="space-y-6">
    <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6">
      <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">Admin workspace</p>
      <h1 className="mt-2 font-heading text-page font-bold tracking-tight text-heading">Overview</h1>
      <p className="mt-2 max-w-3xl text-sm leading-7 text-muted-foreground sm:text-base">Platform-wide requests, collection, recycling, and verified revenue (Asia/Dhaka dates).</p>
    </div>

    {error ? <ErrorMessage onRetry={() => setRevision((n) => n + 1)}>{error}</ErrorMessage>
      : !totals || !analytics ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Loading dashboard" role="status">{Array.from({ length: 9 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}</div>
      : <>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard label="Customers" value={totals.customers} description="Registered customer accounts" />
          <StatCard label="Operators" value={totals.operators} description="Registered operator accounts" />
          <StatCard label="Total requests" value={totals.totalRequests} description="All pickup requests on the platform" />
          <StatCard label="Requested" value={totals.requested} description="Awaiting admin review" />
          <StatCard label="Scheduled" value={totals.scheduled} description="Pickup confirmed" />
          <StatCard label="Completed" value={totals.completed} description="Fully processed" />
          <StatCard label="Actual collected weight" value={`${totals.collectedKg} kg`} description="Collected through completed stages" />
          <StatCard label="Recycled weight" value={`${totals.recycledKg} kg`} description="Processed recyclable output" />
          <StatCard label="Verified revenue" value={bdt(totals.verifiedRevenue)} description="Verified successful payments only" />
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <ChartCard title="Monthly requests" description="Requests created per month (Asia/Dhaka)." empty={analytics.monthlyRequests.length === 0}>
            <ResponsiveContainer width="100%" height="100%"><BarChart data={analytics.monthlyRequests} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" /><XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} /><Tooltip /><Bar isAnimationActive={false} dataKey="count" name="Requests" fill="#2563eb" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer>
          </ChartCard>
          <ChartCard title="Monthly collected kg" description="Actual collected weight by collection month (Asia/Dhaka)." empty={analytics.monthlyCollectedKg.length === 0}>
            <ResponsiveContainer width="100%" height="100%"><LineChart data={analytics.monthlyCollectedKg} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" /><XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} /><YAxis tickLine={false} axisLine={false} fontSize={12} /><Tooltip formatter={(v) => [`${v ?? 0} kg`, "Collected"]} /><Line isAnimationActive={false} type="monotone" dataKey="kg" name="Collected kg" stroke="#0f766e" strokeWidth={2.5} dot={{ r: 3 }} /></LineChart></ResponsiveContainer>
          </ChartCard>
          <ChartCard title="Monthly revenue" description="Verified paid revenue by payment month (Asia/Dhaka). Failed/pending retries excluded." empty={analytics.monthlyRevenue.length === 0}>
            <ResponsiveContainer width="100%" height="100%"><BarChart data={analytics.monthlyRevenue} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" /><XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} /><YAxis tickLine={false} axisLine={false} fontSize={12} /><Tooltip formatter={(v) => [bdt(Number(v ?? 0)), "Revenue"]} /><Bar isAnimationActive={false} dataKey="revenue" name="Revenue (BDT)" fill="#16a34a" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer>
          </ChartCard>
          <ChartCard title="Category collected kg" description="Actual collected weight by category." empty={analytics.categoryKg.length === 0}>
            <ResponsiveContainer width="100%" height="100%"><BarChart data={analytics.categoryKg} layout="vertical" margin={{ left: 8, right: 8, top: 8, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" /><XAxis type="number" tickLine={false} axisLine={false} fontSize={12} /><YAxis type="category" dataKey="name" width={90} tickLine={false} axisLine={false} fontSize={12} /><Tooltip formatter={(v) => [`${v ?? 0} kg`, "Kg"]} /><Bar isAnimationActive={false} dataKey="kg" name="Actual kg" fill="#7c3aed" radius={[0, 6, 6, 0]} /></BarChart></ResponsiveContainer>
          </ChartCard>
          <ChartCard title="Recycled vs non-recycled" description="Processed item output weights." empty={analytics.recycledVsNonRecyclable.every((r) => r.kg === 0)}>
            <ResponsiveContainer width="100%" height="100%"><PieChart><Pie isAnimationActive={false} data={analytics.recycledVsNonRecyclable} dataKey="kg" nameKey="name" innerRadius={58} outerRadius={90} paddingAngle={3} stroke="transparent">{analytics.recycledVsNonRecyclable.map((entry, i) => <Cell key={entry.name} fill={recycledColors[i] ?? colors[i]} />)}</Pie><Tooltip formatter={(v) => [`${v ?? 0} kg`]} /><Legend /></PieChart></ResponsiveContainer>
          </ChartCard>
          <ChartCard title="Request status breakdown" description="All requests by current status." empty={analytics.statusBreakdown.every((r) => r.count === 0)}>
            <ResponsiveContainer width="100%" height="100%"><BarChart data={analytics.statusBreakdown.filter((r) => r.count > 0)} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" /><XAxis dataKey="status" minTickGap={12} angle={-20} textAnchor="end" height={70} tickLine={false} axisLine={false} fontSize={11} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} /><Tooltip /><Bar isAnimationActive={false} dataKey="count" name="Requests" fill="#0891b2" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer>
          </ChartCard>
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <section className="space-y-4 rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6">
            <div><h2 className="font-heading text-xl font-semibold text-heading">Area totals</h2><p className="mt-1 text-sm text-muted-foreground">Requests and collected actual kg by pickup area.</p></div>
            {analytics.areaTotals.length === 0 ? <EmptyState title="No area data" description="Area totals will appear when requests exist." /> : (
              <div className="overflow-x-auto rounded-xl border border-border/70"><table className="w-full min-w-[28rem] text-sm"><thead className="bg-muted/30"><tr className="border-b border-border/70 text-left"><th className="px-4 py-3 font-semibold text-heading">Area</th><th className="px-4 py-3 font-semibold text-heading">Requests</th><th className="px-4 py-3 font-semibold text-heading">Collected kg</th></tr></thead><tbody>
                {analytics.areaTotals.map((row) => <tr key={row.area} className="border-b border-border/60 last:border-0 hover:bg-muted/10"><td className="px-4 py-3 font-medium text-heading">{row.area || "Unknown"}</td><td className="px-4 py-3 text-muted-foreground">{row.requests}</td><td className="px-4 py-3 text-muted-foreground">{row.collectedKg}</td></tr>)}
              </tbody></table></div>
            )}
          </section>
          <section className="space-y-4 rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6">
            <div><h2 className="font-heading text-xl font-semibold text-heading">Recycling center performance</h2><p className="mt-1 text-sm text-muted-foreground">Processed items and output weights by recycling center.</p></div>
            {analytics.centerPerformance.length === 0 ? <EmptyState title="No recycling data" description="Center performance appears after items are processed." /> : (
              <div className="overflow-x-auto rounded-xl border border-border/70"><table className="w-full min-w-[34rem] text-sm"><thead className="bg-muted/30"><tr className="border-b border-border/70 text-left"><th className="px-4 py-3 font-semibold text-heading">Center</th><th className="px-4 py-3 font-semibold text-heading">Processed items</th><th className="px-4 py-3 font-semibold text-heading">Recycled kg</th><th className="px-4 py-3 font-semibold text-heading">Non-recyclable kg</th></tr></thead><tbody>
                {analytics.centerPerformance.map((row) => <tr key={row.name} className="border-b border-border/60 last:border-0 hover:bg-muted/10"><td className="px-4 py-3 font-medium text-heading">{row.name}</td><td className="px-4 py-3 text-muted-foreground">{row.processedItems}</td><td className="px-4 py-3 text-muted-foreground">{row.recycledKg}</td><td className="px-4 py-3 text-muted-foreground">{row.nonRecyclableKg}</td></tr>)}
              </tbody></table></div>
            )}
          </section>
        </div>
      </>}
  </section>;
}
