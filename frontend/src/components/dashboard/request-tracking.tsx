"use client";

import { useListQuery, ListControls, ListPages } from "@/components/shared/list-controls";
import { notificationStore } from "@/lib/notification-store";
import { RecyclingProgress } from "@/components/shared/recycling-progress";
import { PayButton, bdt } from "./payment-actions";
import Link from "next/link";
import { useEffect, useState, type ComponentProps } from "react";
import { CalendarDays, Clock3, MapPin, Package, Phone, UserRound } from "lucide-react";
import { PaymentBadge, StatusBadge } from "@/components/shared/status-badge";
import { OperatorPickupForm } from "@/components/operator/operator-pickup-form";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState, ErrorMessage } from "@/components/shared/feedback";
import { LoadingButton } from "@/components/shared/loading-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";

type Workspace = "customer" | "admin" | "operator";
const requestViews = {
  customer: { api: "/api/requests/my", page: "/dashboard/requests", title: "My requests", eyebrow: "Customer workspace", description: "Track pickup progress, review details, and take action when a payment is due." },
  admin: { api: "/api/admin/requests", page: "/admin/requests", title: "Request review", eyebrow: "Admin workspace", description: "Review and manage pickup requests." },
  operator: { api: "/api/operator/requests", page: "/operator/requests", title: "Assigned requests", eyebrow: "Operator workspace", description: "Handle assigned pickups and collections." },
};

type Status = ComponentProps<typeof StatusBadge>["status"];
interface Summary {
  customerName?: string; _id: string; requestNumber: string; createdAt: string; status: Status;
  paymentStatus: ComponentProps<typeof PaymentBadge>["status"]; estimatedFee: number; finalFee?: number;
  items: { categoryName: string }[];
}
interface Details extends Summary {
  customerName: string; customerPhone: string; operatorName: string | null; operatorId?: string;
  pickup: { address: string; areaName: string; preferredDate: string; preferredTimeSlot: string; instructions?: string };
  schedule?: { confirmedDate: string; timeSlot: string };
  collection?: { proofImage?: string; notes?: string; collectedAt: string }; rejectionReason?: string; cancellationReason?: string;
  items: { categoryId: string; categoryName: string; estimatedWeight: number; actualWeight?: number; pricePerKg: number;
    description?: string; processingStatus: string; recycling?: { recyclableWeight: number; nonRecyclableWeight: number; recyclingCenterName?: string; notes?: string; processedAt: string } }[];
  statusHistory: { status: Status; changedAt: string; reason?: string }[];
}
const statuses: Status[] = ["REQUESTED", "APPROVED", "SCHEDULED", "COLLECTED", "AWAITING_PAYMENT", "PAID", "COMPLETED", "REJECTED", "CANCELLED"];
const money = (amount?: number) => amount === undefined ? "Pending" : bdt(amount);
const date = (value: string) => new Date(value).toLocaleString();

function useTracking<T>(path: string, revision = 0): { data?: T; error?: string; retry: () => void } {
  const [attempt, reload] = useState(0);
  const key = path + "#" + revision + "#" + attempt;
  const [result, setResult] = useState<{ key: string; data?: T; error?: string }>();
  useEffect(() => {
    const controller = new AbortController();
    async function read() {
      try {
        const res = await apiFetch(path, { signal: controller.signal, cache: "no-store" });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error?.message || "Could not load requests.");
        if (!controller.signal.aborted) {
          setResult({ key, data: body });
          if (body.paymentStatus === "PAID") void notificationStore.refresh();
        }
      } catch (e) {
        if (!controller.signal.aborted) setResult({ key, error: e instanceof Error ? e.message : "Could not load requests." });
      }
    }
    void read();
    return () => controller.abort();
  }, [path, key]);
  return { ...(result?.key === key ? result : {}), retry: () => reload((n) => n + 1) };
}

function Badges({ record }: { record: Summary }) {
  return <span className="inline-flex flex-wrap gap-2"><StatusBadge status={record.status} /><PaymentBadge status={record.paymentStatus} /></span>;
}

export function RequestList() { return <TrackingList />; }

export function TrackingList({ workspace = "customer" }: { workspace?: Workspace }) {
  const admin = workspace === "admin";
  const view = requestViews[workspace];
  const list = useListQuery("newest");
  const { params, page } = list;
  const { data, error, retry } = useTracking<{ requests: Summary[]; total: number; pageSize: number }>((view.api + "?") + params);
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  return <section className="space-y-5">
    <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6">
      <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">{view.eyebrow}</p>
      <h1 className="mt-2 font-heading text-page font-bold tracking-tight text-heading">{view.title}</h1>
      <p className="mt-2 max-w-3xl text-sm leading-7 text-muted-foreground sm:text-base">{view.description}</p>
    </div>
    <ListControls list={list} label={admin ? "Request number or customer name" : "Request number"} statuses={statuses} payment />
    {error ? <ErrorMessage onRetry={retry}>{error}</ErrorMessage> : !data ? <div className="space-y-3" role="status" aria-live="polite">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-28 animate-pulse rounded-2xl border border-border/70 bg-muted/30" />)}<span className="sr-only">Loading requests...</span></div> : <>
      {!data.requests.length ? <EmptyState title="No matching requests" description="Try adjusting your search or filters, or create a new pickup request when you are ready." action={workspace === "customer" ? <Link className="inline-flex min-h-10 items-center rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground" href="/dashboard/request-pickup">Request pickup</Link> : undefined} /> : <div className="space-y-3">
        {data.requests.map((r) => <article key={r._id} className="rounded-2xl border border-border/80 bg-card p-4 shadow-sm shadow-black/[0.02] transition-colors hover:bg-muted/10 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 space-y-3">
              <div className="space-y-1">
                <Link className="inline-flex break-all font-heading text-lg font-semibold text-heading underline-offset-4 hover:underline" href={view.page + "/" + r._id}>{r.requestNumber}</Link>
                <p className="text-sm text-muted-foreground">{date(r.createdAt)}</p>
              </div>
              {workspace !== "customer" && <p className="text-sm font-medium text-heading">{r.customerName}</p>}
              <p className="text-sm leading-6 text-muted-foreground"><span className="font-medium text-heading">Materials:</span> {r.items.map((i) => i.categoryName).join(", ") || "No items"}</p>
              <Badges record={r} />
            </div>
            <div className="grid gap-3 rounded-xl border border-border/70 bg-muted/20 p-4 text-sm sm:grid-cols-2 lg:min-w-64 lg:grid-cols-1">
              <div><p className="text-muted-foreground">Estimated fee</p><p className="mt-1 font-semibold text-heading">{money(r.estimatedFee)}</p></div>
              <div><p className="text-muted-foreground">Final fee</p><p className="mt-1 font-semibold text-heading">{money(r.finalFee)}</p></div>
              <Link className="inline-flex min-h-10 items-center justify-center rounded-xl border border-input bg-white px-4 font-medium text-foreground transition-colors hover:bg-muted sm:col-span-2 lg:col-span-1" href={view.page + "/" + r._id}>View details</Link>
            </div>
          </div>
        </article>)}
      </div>}
      <ListPages page={page} totalPages={totalPages} />
    </>}
  </section>;
}

export function RequestDetails({ id, workspace = "customer" }: { id: string; workspace?: Workspace }) {
  const view = requestViews[workspace];
  const path = view.api + "/" + encodeURIComponent(id);
  const [revision, refresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const { data: r, error, retry } = useTracking<Details>(path, revision);
  useEffect(() => {
    const reload = () => refresh((n) => n + 1);
    window.addEventListener("ecobin-payment", reload);
    window.addEventListener("pageshow", reload);
    return () => { window.removeEventListener("ecobin-payment", reload); window.removeEventListener("pageshow", reload); };
  }, []);
  async function cancel() {
    setBusy(true); setProblem("");
    try {
      const res = await apiFetch(path + "/cancel", { method: "PATCH", body: "{}" });
      if (!res.ok) throw new Error((await res.json()).error?.message || "Cancellation failed.");
    } catch (e) { setProblem(e instanceof Error ? e.message : "Cancellation failed."); }
    finally { refresh((n) => n + 1); setBusy(false); }
  }
  const canCancel = workspace === "customer" && r && ["REQUESTED", "APPROVED", "SCHEDULED"].includes(r.status);
  return <section className="space-y-5">
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <Link className="inline-flex items-center rounded-lg text-muted-foreground underline-offset-4 hover:text-heading hover:underline" href={view.page}>{view.title}</Link>
      <span aria-hidden="true" className="text-muted-foreground">/</span>
      <span className="font-medium text-heading">Request details</span>
    </div>

    {problem && <ErrorMessage>{problem}</ErrorMessage>}
    {error ? <ErrorMessage onRetry={retry}>{error}</ErrorMessage> : !r ? <div className="space-y-4" role="status" aria-live="polite"><div className="h-28 animate-pulse rounded-2xl border border-border/70 bg-muted/30" /><div className="h-48 animate-pulse rounded-2xl border border-border/70 bg-muted/30" /><span className="sr-only">Loading request...</span></div> : <>
      <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">Pickup request</p>
            <h1 className="break-all font-heading text-2xl font-bold tracking-tight text-heading sm:text-3xl">{r.requestNumber}</h1>
            <p className="text-sm text-muted-foreground">Created {date(r.createdAt)}</p>
          </div>
          <Badges record={r} />
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,0.9fr)]">
        <div className="space-y-5">
          <section className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6">
            <h2 className="font-heading text-xl font-semibold text-heading">Pickup details</h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="flex gap-3"><UserRound aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" /><div><dt className="text-sm text-muted-foreground">Customer</dt><dd className="font-medium text-heading">{r.customerName}</dd></div></div>
              <div className="flex gap-3"><Phone aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" /><div><dt className="text-sm text-muted-foreground">Phone</dt><dd className="font-medium text-heading">{r.customerPhone}</dd></div></div>
              <div className="flex gap-3 sm:col-span-2"><MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" /><div><dt className="text-sm text-muted-foreground">Pickup address</dt><dd className="font-medium text-heading">{r.pickup.address}</dd><dd className="text-sm text-muted-foreground">{r.pickup.areaName}</dd></div></div>
              <div className="flex gap-3"><CalendarDays aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" /><div><dt className="text-sm text-muted-foreground">Preferred slot</dt><dd className="font-medium text-heading">{r.pickup.preferredDate}</dd><dd className="text-sm text-muted-foreground">{r.pickup.preferredTimeSlot}</dd></div></div>
              <div className="flex gap-3"><Clock3 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" /><div><dt className="text-sm text-muted-foreground">Confirmed schedule</dt><dd className="font-medium text-heading">{r.schedule ? r.schedule.confirmedDate : "Pending"}</dd><dd className="text-sm text-muted-foreground">{r.schedule ? r.schedule.timeSlot : "Not scheduled yet"}</dd></div></div>
              <div className="flex gap-3 sm:col-span-2"><Package aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" /><div><dt className="text-sm text-muted-foreground">Assigned operator</dt><dd className="font-medium text-heading">{r.operatorName || r.operatorId || "Unassigned"}</dd></div></div>
            </dl>
            {r.pickup.instructions && <div className="mt-4 rounded-xl border border-border/70 bg-muted/20 p-4"><p className="text-sm font-medium text-heading">Instructions</p><p className="mt-1 text-sm leading-7 text-muted-foreground">{r.pickup.instructions}</p></div>}
            {r.collection && <div className="mt-4 rounded-xl border border-border/70 bg-muted/20 p-4"><p className="text-sm font-medium text-heading">Collection</p><p className="mt-1 text-sm text-muted-foreground">Collected {date(r.collection.collectedAt)}{r.collection.notes ? ` · ${r.collection.notes}` : ""}</p>{r.collection.proofImage && <a className="mt-2 inline-flex text-sm font-medium text-primary underline-offset-4 hover:underline" href={r.collection.proofImage} target="_blank" rel="noreferrer">View collection proof</a>}</div>}
          </section>

          <section className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-heading text-xl font-semibold text-heading">Materials and fees</h2>
              <p className="text-sm text-muted-foreground">{r.items.length} item{r.items.length === 1 ? "" : "s"}</p>
            </div>
            <div className="mt-4 space-y-3">
              {r.items.map((i) => <article key={i.categoryId} className="rounded-xl border border-border/70 bg-white p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h3 className="font-semibold text-heading">{i.categoryName}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{money(i.pricePerKg)}/kg · Estimated {i.estimatedWeight} kg · Actual {i.actualWeight === undefined ? "pending" : `${i.actualWeight} kg`}</p>
                  </div>
                  <p className="text-sm font-medium text-heading">{money((i.actualWeight ?? 0) * i.pricePerKg)}</p>
                </div>
                {i.description && <p className="mt-3 text-sm leading-6 text-muted-foreground">{i.description}</p>}
                <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  <p className="text-muted-foreground"><span className="font-medium text-heading">Recycling:</span> {i.recycling ? `${i.recycling.recyclableWeight} kg recyclable, ${i.recycling.nonRecyclableWeight} kg non-recyclable` : i.processingStatus.toLowerCase()}</p>
                  {i.recycling && <p className="text-muted-foreground">{date(i.recycling.processedAt)}{i.recycling.recyclingCenterName ? ` · ${i.recycling.recyclingCenterName}` : ""}{i.recycling.notes ? ` · ${i.recycling.notes}` : ""}</p>}
                </div>
              </article>)}
            </div>
            <div className="mt-4 grid gap-3 rounded-xl border border-border/70 bg-muted/20 p-4 sm:grid-cols-2">
              <p className="text-sm text-muted-foreground">Estimated fee: <span className="font-semibold text-heading">{money(r.estimatedFee)}</span></p>
              <p className="text-sm text-muted-foreground sm:text-right">Final fee: <span className="font-semibold text-heading">{money(r.finalFee)}</span></p>
            </div>
          </section>

          {["PAID", "COMPLETED"].includes(r.status) && <section className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6">
            <h2 className="font-heading text-xl font-semibold text-heading">Recycling summary</h2>
            <div className="mt-4"><RecyclingProgress items={r.items} /></div>
          </section>}
        </div>

        <div className="space-y-5">
          {workspace === "customer" && r.status === "AWAITING_PAYMENT" && r.paymentStatus !== "PAID" && r.finalFee !== undefined && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-5 shadow-sm shadow-black/[0.02]">
              <p className="text-sm font-semibold uppercase tracking-[0.14em] text-amber-800">Payment due</p>
              <p className="mt-2 font-heading text-2xl font-semibold text-heading">{money(r.finalFee)}</p>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">Payment is collected at checkout. Your request stays unpaid until payment is verified.</p>
              <div className="mt-4"><PayButton requestId={r._id} label={r.paymentStatus === "PENDING" ? "Resume checkout" : "Pay now"} /></div>
            </div>
          )}

          {r.rejectionReason && <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-5"><p className="text-sm font-semibold text-rose-800">Rejection reason</p><p className="mt-2 text-sm leading-7 text-rose-900/80">{r.rejectionReason}</p></div>}
          {r.cancellationReason && <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-5"><p className="text-sm font-semibold text-zinc-800">Cancellation reason</p><p className="mt-2 text-sm leading-7 text-muted-foreground">{r.cancellationReason}</p></div>}

          <section className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6">
            <h2 className="font-heading text-xl font-semibold text-heading">Status timeline</h2>
            <ol className="mt-5 space-y-0">
              {r.statusHistory.map((h, index) => {
                const last = index === r.statusHistory.length - 1;
                return <li key={index} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
                  <div className="flex flex-col items-center">
                    <span className={cn("mt-1 grid size-3 place-items-center rounded-full ring-4 ring-white", last ? "bg-primary" : "bg-border")} aria-hidden="true" />
                    {!last && <span className="mt-1 w-px flex-1 bg-border" aria-hidden="true" />}
                  </div>
                  <div className={cn("pb-5", last && "pb-0")}>
                    <div className="flex flex-wrap items-center gap-2"><StatusBadge status={h.status} /><span className="text-sm text-muted-foreground">{date(h.changedAt)}</span></div>
                    {h.reason && <p className="mt-2 text-sm leading-6 text-muted-foreground">{h.reason}</p>}
                  </div>
                </li>;
              })}
            </ol>
          </section>

          {workspace === "operator" && (r.status === "APPROVED" || r.status === "SCHEDULED") &&
            <OperatorPickupForm path={path} scheduling={r.status === "APPROVED"} items={r.items} pickup={r.pickup}
              onRefresh={(message) => { setProblem(message); refresh((n) => n + 1); }} />}
          {workspace === "operator" && r.status === "COLLECTED" && <ConfirmFeeAction path={path} items={r.items} onRefresh={(message) => { setProblem(message); refresh((n) => n + 1); }} />}
          {workspace === "admin" && (["REQUESTED", "APPROVED", "SCHEDULED"].includes(r.status) && <ReviewActions record={r} path={path} onSaved={() => refresh((n) => n + 1)} />)}
          {canCancel && <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02]">
            <h2 className="font-heading text-lg font-semibold text-heading">Need to cancel?</h2>
            <p className="mt-2 text-sm leading-7 text-muted-foreground">You can cancel this pickup while it is still in a pre-collection stage.</p>
            <div className="mt-4">{busy ? <p role="status" className="text-sm text-muted-foreground">Cancelling...</p> : <ConfirmDialog triggerLabel="Cancel request" title="Cancel this pickup?" description={"This will cancel pickup " + r.requestNumber + " and notify the collection team."} confirmLabel="Confirm cancellation" onConfirm={cancel} />}</div>
          </div>}
        </div>
      </div>
    </>}
  </section>;
}

function ConfirmFeeAction({ path, items, onRefresh }: { path: string; items: Details["items"]; onRefresh: (error: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const total = items.reduce((sum, item) => sum + (item.actualWeight ?? 0) * item.pricePerKg, 0);
  async function confirmFee() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await apiFetch(path + "/confirm-fee", { method: "PATCH", body: "{}" });
      if (!response.ok) {
        const message = (await response.json()).error?.message || "Could not confirm fee.";
        if ([403, 404, 409].includes(response.status)) { onRefresh(message); return; }
        throw new Error(message);
      }
      onRefresh("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not confirm fee.");
    } finally {
      setBusy(false);
    }
  }
  return <section className="space-y-4 rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6">
    <h2 className="font-heading text-xl font-semibold text-heading">Confirm final fee</h2>
    <p className="text-sm leading-7 text-muted-foreground">Calculated from saved category prices and recorded actual weights. Prices and totals cannot be edited.</p>
    <div className="space-y-2">
      {items.map((item) => (
        <div key={item.categoryId} className="flex items-center justify-between gap-4 rounded-lg bg-muted/20 px-3 py-2 text-sm">
          <span className="text-muted-foreground">{item.categoryName}: {item.actualWeight ?? 0} kg × {money(item.pricePerKg)}/kg</span>
          <span className="font-medium text-heading">{money((item.actualWeight ?? 0) * item.pricePerKg)}</span>
        </div>
      ))}
    </div>
    <p className="font-semibold text-heading">Final total: {money(total)}</p>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    <LoadingButton type="button" loading={busy} onClick={confirmFee}>Confirm final fee</LoadingButton>
  </section>;
}

function ReviewActions({ record, path, onSaved }: { record: Details; path: string; onSaved: () => void }) {
  const assignment = record.status === "REQUESTED" ? "approve" : "reassign";
  const [action, setAction] = useState(assignment);
  const [operatorId, setOperator] = useState("");
  const [reason, setReason] = useState("");
  const [page, setPage] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const { data, error: directoryError, retry: retryDirectory } = useTracking<{ operators: { id: string; name: string }[]; totalPages: number }>(
    "/api/admin/operators?status=active&pageSize=20&page=" + page);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    if (action !== "approve" && !window.confirm(action === "reassign" ? "Reassign this pickup and clear its confirmed schedule?" : "Confirm your decision to " + action + " pickup " + record.requestNumber + "?")) return;
    setSaving(true);
    setError("");
    try {
      const fields = action === assignment ? { operatorId } : reason.trim() ? { reason: reason.trim() } : {};
      const response = await apiFetch(path, { method: "PATCH", body: JSON.stringify({ action, ...fields }) });
      if (!response.ok) throw new Error((await response.json()).error?.message || "Review failed.");
      onSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Review failed.");
    } finally {
      setSaving(false);
    }
  }
  return <form onSubmit={submit} className="space-y-4 rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6">
    <h2 className="font-heading text-xl font-semibold text-heading">Review decision</h2>
    <label className="block space-y-2 text-sm font-medium text-heading">Action <select className="block h-10 w-full rounded-xl border border-input bg-white px-3 text-sm font-normal" value={action} onChange={(e) => setAction(e.target.value)}>
      <option value={assignment}>{assignment === "approve" ? "Approve and assign" : "Reassign and clear schedule"}</option>
      <option value="reject">Reject request</option><option value="cancel">Cancel request</option>
    </select></label>
    {action === assignment ? <>
      <label className="block space-y-2 text-sm font-medium text-heading">Active operator <select className="block h-10 w-full rounded-xl border border-input bg-white px-3 text-sm font-normal" required value={operatorId} onChange={(e) => setOperator(e.target.value)}>
        <option value="">Select an operator</option>
        {data?.operators.filter((op) => op.id !== record.operatorId || action === "approve").map((op) => <option key={op.id} value={op.id}>{op.name}</option>)}
      </select></label>
      {directoryError && <ErrorMessage onRetry={retryDirectory}>{directoryError}</ErrorMessage>}
      {data && data.totalPages > 1 && <div className="flex items-center gap-2">
        <Button type="button" variant="outline" disabled={page === 1} onClick={() => { setPage(page - 1); setOperator(""); }}>Previous operators</Button>
        <span className="text-sm text-muted-foreground">{page} / {data.totalPages}</span>
        <Button type="button" variant="outline" disabled={page >= data.totalPages} onClick={() => { setPage(page + 1); setOperator(""); }}>Next operators</Button>
      </div>}
    </> : <label className="block space-y-2 text-sm font-medium text-heading">{action === "reject" ? "Rejection reason" : "Cancellation reason (optional)"}
      <Input value={reason} required={action === "reject"} minLength={action === "reject" ? 5 : 1} maxLength={300} onChange={(e) => setReason(e.target.value)} />
    </label>}
    {error && <ErrorMessage>{error}</ErrorMessage>}
    <Button disabled={saving || (action === assignment && !operatorId)} type="submit">{saving ? "Saving..." : "Confirm decision"}</Button>
  </form>;
}
