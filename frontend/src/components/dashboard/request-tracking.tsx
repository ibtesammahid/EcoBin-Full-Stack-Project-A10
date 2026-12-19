"use client";

import { notificationStore } from "@/lib/notification-store";
import { RecyclingProgress } from "@/components/shared/recycling-progress";
import { PayButton, bdt } from "./payment-actions";
import Link from "next/link";
import { useEffect, useState, type ComponentProps } from "react";
import { PaymentBadge, StatusBadge } from "@/components/shared/status-badge";
import { OperatorPickupForm } from "@/components/operator/operator-pickup-form";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ErrorMessage } from "@/components/shared/feedback";
import { LoadingButton } from "@/components/shared/loading-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api-client";

type Workspace = "customer" | "admin" | "operator";
const requestViews = {
  customer: {api: "/api/requests/my", page: "/dashboard/requests", title: "My requests"},
  admin: {api: "/api/admin/requests", page: "/admin/requests", title: "Request review"},
  operator: {api: "/api/operator/requests", page: "/operator/requests", title: "Assigned requests"},
};

type Status = ComponentProps<typeof StatusBadge>["status"];
interface Summary {
  customerName?: string; _id: string; requestNumber: string; createdAt: string; status: Status;
  paymentStatus: ComponentProps<typeof PaymentBadge>["status"]; estimatedFee: number; finalFee?: number;
  items: {categoryName: string}[];
}
interface Details extends Summary {
  customerName: string; customerPhone: string; operatorName: string | null; operatorId?: string;
  pickup: { address: string; areaName: string; preferredDate: string; preferredTimeSlot: string; instructions?: string };
  schedule?: { confirmedDate: string; timeSlot: string };
  collection?: { proofImage?: string; notes?: string; collectedAt: string }; rejectionReason?: string; cancellationReason?: string;
  items: {categoryId: string; categoryName: string; estimatedWeight: number; actualWeight?: number; pricePerKg: number;
    description?: string; processingStatus: string; recycling?: {recyclableWeight:number; nonRecyclableWeight:number; recyclingCenterName?:string; notes?:string; processedAt:string} }[];
  statusHistory: {status: Status; changedAt:string; reason?:string}[];
}
const statuses: Status[] = ["REQUESTED","APPROVED","SCHEDULED","COLLECTED","AWAITING_PAYMENT","PAID","COMPLETED","REJECTED","CANCELLED"];
const money = (amount?: number) => amount === undefined ? "Pending" : bdt(amount);
const date = (value: string) => new Date(value).toLocaleString();

function useTracking<T>(path: string, revision = 0): { data?: T; error?: string } {
  const key = path + "#" + revision;
  const [result, setResult] = useState<{key:string; data?:T; error?:string}>();
  useEffect(() => {
    const controller = new AbortController();
    async function read() {
      try {
        const res = await apiFetch(path, { signal: controller.signal, cache:"no-store" });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error?.message || "Could not load requests.");
        if (!controller.signal.aborted) {
          setResult({key,data:body});
          if (body.paymentStatus === "PAID") void notificationStore.refresh();
        }
      } catch (e) {
        if (!controller.signal.aborted) setResult({key,error:e instanceof Error ? e.message : "Could not load requests."});
      }
    }
    void read();
    return () => controller.abort();
  }, [path,key]);
  return result?.key === key ? result : {};
}

function Badges({record}: {record: Summary}) {
  return <span className="inline-flex flex-wrap gap-2"><StatusBadge status={record.status}/><PaymentBadge status={record.paymentStatus}/></span>;
}

export function RequestList() { return <TrackingList/>; }

export function TrackingList({workspace = "customer"}: {workspace?: Workspace}) {
  const admin = workspace === "admin";
  const view = requestViews[workspace];
  const [paymentStatus,setPayment] = useState("");
  const [input,setInput] = useState("");
  const [query,setQuery] = useState("");
  const [status,setStatus] = useState("");
  const [sort,setSort] = useState("newest");
  const [page,setPage] = useState(1);
  const params = new URLSearchParams({q:query,sort,...(admin && paymentStatus && {paymentStatus}),page:String(page),...(status && {status})});
  const {data,error} = useTracking<{requests:Summary[];total:number;pageSize:number}>((view.api + "?") + params);
  return <section className="space-y-5"><h1 className="text-page font-bold">{view.title}</h1>
    <form className="flex flex-wrap items-end gap-3" onSubmit={e=>{e.preventDefault();setQuery(input.trim());setPage(1);}}>
      <label>{admin ? "Request number or customer name" : "Request number"}<Input value={input} maxLength={100} onChange={e=>setInput(e.target.value)}/></label>
      <Button type="submit">Search</Button>
      <label>Status <select value={status} onChange={e=>{setStatus(e.target.value);setPage(1);}}><option value="">All statuses</option>{statuses.map(s=><option key={s} value={s}>{s.replaceAll("_"," ").toLowerCase()}</option>)}</select></label>
      {admin && <label>Payment <select value={paymentStatus} onChange={e=>{setPayment(e.target.value);setPage(1);}}>
        <option value="">All payments</option>{["UNPAID","PENDING","PAID","FAILED"].map(value=><option key={value}>{value}</option>)}
      </select></label>}
      <label>Date <select value={sort} onChange={e=>{setSort(e.target.value);setPage(1);}}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></label>
    </form>
    {error ? <ErrorMessage>{error}</ErrorMessage> : !data ? <p role="status">Loading requests…</p> : <>
      {!data.requests.length && <p>No matching requests.</p>}
      {data.requests.map(r=><article key={r._id} className="space-y-2 rounded-xl border bg-card p-4">
        <Link className="break-all font-semibold underline" href={view.page+"/"+r._id}>{r.requestNumber}</Link>
        {workspace !== "customer" && <p>{r.customerName}</p>}<p>{date(r.createdAt)} · {r.items.map(i=>i.categoryName).join(", ")}</p>
        <Badges record={r}/><p>Estimated {money(r.estimatedFee)} · Final {money(r.finalFee)}</p>
      </article>)}
      <nav aria-label="Request pages" className="flex items-center gap-3">
        <Button disabled={page===1} onClick={()=>setPage(page-1)}>Previous</Button>
        <span>Page {page} of {Math.max(1,Math.ceil(data.total/data.pageSize))}</span>
        <Button disabled={page*data.pageSize>=data.total} onClick={()=>setPage(page+1)}>Next</Button>
      </nav>
    </>}
  </section>;
}

export function RequestDetails({id, workspace = "customer"}:{id:string; workspace?:Workspace}) {
  const view = requestViews[workspace];
  const path = view.api+"/"+encodeURIComponent(id);
  const [revision,refresh] = useState(0);
  const [busy,setBusy] = useState(false);
  const [problem,setProblem] = useState("");
  const {data:r,error} = useTracking<Details>(path,revision);
  useEffect(()=>{
    const reload=()=>refresh(n=>n+1);
    window.addEventListener("ecobin-payment",reload);
    window.addEventListener("pageshow",reload);
    return ()=>{window.removeEventListener("ecobin-payment",reload);window.removeEventListener("pageshow",reload);};
  },[]);
  async function cancel() {
    setBusy(true);setProblem("");
    try {
      const res = await apiFetch(path+"/cancel",{method:"PATCH",body:"{}"});
      if (!res.ok) throw new Error((await res.json()).error?.message || "Cancellation failed.");
    } catch(e) { setProblem(e instanceof Error ? e.message : "Cancellation failed."); }
    finally {refresh(n=>n+1);setBusy(false);}
  }
  return <section className="max-w-3xl space-y-5">
    <Link className="underline" href={view.page}>{view.title}</Link>
    {problem && <ErrorMessage>{problem}</ErrorMessage>}
    {error ? <ErrorMessage>{error}</ErrorMessage> : !r ? <p role="status">Loading request…</p> : <>
      <h1 className="break-all text-section font-bold">{r.requestNumber}</h1><Badges record={r}/>
      <h2 className="text-xl font-semibold">Pickup details</h2>
      <p>{r.customerName} · {r.customerPhone}</p><p>{r.pickup.address} · {r.pickup.areaName}</p>
      <p>Preferred: {r.pickup.preferredDate} · {r.pickup.preferredTimeSlot}</p>
      <p>Confirmed: {r.schedule ? r.schedule.confirmedDate+" · "+r.schedule.timeSlot : "Pending"}</p>
      <p>Operator: {r.operatorName || r.operatorId || "Unassigned"}</p>
      {r.pickup.instructions && <p>Instructions: {r.pickup.instructions}</p>}
      {r.collection && <p>Collected {date(r.collection.collectedAt)} · {r.collection.notes}</p>}
      {r.collection?.proofImage && <a className="underline" href={r.collection.proofImage} target="_blank" rel="noreferrer">View collection proof</a>}
      {["PAID","COMPLETED"].includes(r.status) && <section className="space-y-2"><h2 className="text-xl font-semibold">Recycling summary</h2><RecyclingProgress items={r.items}/></section>}
      <h2 className="text-xl font-semibold">Materials and fees</h2>
      {r.items.map(i=><article key={i.categoryId} className="rounded-xl border bg-card p-4">
        <h3 className="font-semibold">{i.categoryName}</h3><p>{money(i.pricePerKg)}/kg · Estimated {i.estimatedWeight} kg · Actual {i.actualWeight === undefined ? "pending" : i.actualWeight+" kg"}</p>
        {i.description && <p>{i.description}</p>}
        <p>Recycling: {i.recycling ? i.recycling.recyclableWeight+" kg recyclable, "+i.recycling.nonRecyclableWeight+" kg non-recyclable" : i.processingStatus.toLowerCase()}</p>
        {i.recycling && <p>{date(i.recycling.processedAt)} · {i.recycling.recyclingCenterName} {i.recycling.notes}</p>}
      </article>)}
      <p>Estimated fee: {money(r.estimatedFee)} · Final fee: {money(r.finalFee)}</p>
      {workspace === "customer" && r.status === "AWAITING_PAYMENT" && r.paymentStatus !== "PAID" && r.finalFee !== undefined && (
        <div className="rounded-xl border bg-card p-4 space-y-2">
          <p className="font-medium">Final fee ready: {money(r.finalFee)}</p>
          <p className="text-sm text-muted-foreground">Payment is collected at checkout. Your request stays unpaid until payment is verified.</p>
          <PayButton requestId={r._id} label={r.paymentStatus === "PENDING" ? "Resume checkout" : "Pay now"}/>
        </div>
      )}
      {r.rejectionReason && <p>Rejection reason: {r.rejectionReason}</p>}
      {r.cancellationReason && <p>Cancellation reason: {r.cancellationReason}</p>}
      <h2 className="text-xl font-semibold">Status timeline</h2><ol className="space-y-2">{r.statusHistory.map((h,index)=><li key={index}><StatusBadge status={h.status}/> {date(h.changedAt)} {h.reason}</li>)}</ol>
      {workspace === "operator" && (r.status === "APPROVED" || r.status === "SCHEDULED") &&
        <OperatorPickupForm path={path} scheduling={r.status === "APPROVED"} items={r.items} pickup={r.pickup}
          onRefresh={message=>{setProblem(message);refresh(n=>n+1);}}/>}
      {workspace === "operator" && r.status === "COLLECTED" && <ConfirmFeeAction path={path} items={r.items} onRefresh={message=>{setProblem(message);refresh(n=>n+1);}}/>}
      {workspace === "admin" && (["REQUESTED","APPROVED","SCHEDULED"].includes(r.status) && <ReviewActions record={r} path={path} onSaved={()=>refresh(n=>n+1)}/>)}
      {workspace === "customer" && (busy ? <p role="status">Cancelling…</p> : ["REQUESTED","APPROVED","SCHEDULED"].includes(r.status) && <ConfirmDialog triggerLabel="Cancel request" title="Cancel this pickup?" description={"This will cancel pickup "+r.requestNumber+" and notify the collection team."} confirmLabel="Confirm cancellation" onConfirm={cancel}/>)}
    </>}
  </section>;
}

function ConfirmFeeAction({path, items, onRefresh}:{path:string; items:Details["items"]; onRefresh:(error:string)=>void}) {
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
        if ([403,404,409].includes(response.status)) { onRefresh(message); return; }
        throw new Error(message);
      }
      onRefresh("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not confirm fee.");
    } finally {
      setBusy(false);
    }
  }
  return <section className="space-y-4 rounded-xl border bg-card p-5">
    <h2 className="text-xl font-semibold">Confirm final fee</h2>
    <p className="text-sm text-muted-foreground">Calculated from saved category prices and recorded actual weights. Prices and totals cannot be edited.</p>
    <div className="space-y-2">
      {items.map(item => (
        <div key={item.categoryId} className="flex items-center justify-between gap-4 text-sm">
          <span>{item.categoryName}: {item.actualWeight ?? 0} kg × {money(item.pricePerKg)}/kg</span>
          <span className="font-medium">{money((item.actualWeight ?? 0) * item.pricePerKg)}</span>
        </div>
      ))}
    </div>
    <p className="font-semibold">Final total: {money(total)}</p>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    <LoadingButton type="button" loading={busy} onClick={confirmFee}>Confirm final fee</LoadingButton>
  </section>;
}

function ReviewActions({record, path, onSaved}: {record: Details; path: string; onSaved: () => void}) {
  const assignment = record.status === "REQUESTED" ? "approve" : "reassign";
  const [action, setAction] = useState(assignment);
  const [operatorId, setOperator] = useState("");
  const [reason, setReason] = useState("");
  const [page, setPage] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const {data, error: directoryError} = useTracking<{operators: {id:string; name:string}[]; totalPages:number}>(
    "/api/admin/operators?status=active&pageSize=20&page=" + page);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const fields = action === assignment ? {operatorId} : reason.trim() ? {reason:reason.trim()} : {};
      const response = await apiFetch(path, {method:"PATCH", body:JSON.stringify({action, ...fields})});
      if (!response.ok) throw new Error((await response.json()).error?.message || "Review failed.");
      onSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Review failed.");
    } finally {
      setSaving(false);
    }
  }
  return <form onSubmit={submit} className="space-y-4 rounded-xl border bg-card p-5">
    <h2 className="text-xl font-semibold">Review decision</h2>
    <label className="block">Action <select value={action} onChange={e=>setAction(e.target.value)}>
      <option value={assignment}>{assignment === "approve" ? "Approve and assign" : "Reassign and clear schedule"}</option>
      <option value="reject">Reject request</option><option value="cancel">Cancel request</option>
    </select></label>
    {action === assignment ? <>
      <label>Active operator <select required value={operatorId} onChange={e=>setOperator(e.target.value)}>
        <option value="">Select an operator</option>
        {data?.operators.filter(op=>op.id !== record.operatorId || action === "approve").map(op=><option key={op.id} value={op.id}>{op.name}</option>)}
      </select></label>
      {directoryError && <ErrorMessage>{directoryError}</ErrorMessage>}
      {data && data.totalPages > 1 && <div className="flex items-center gap-2">
        <Button type="button" disabled={page===1} onClick={()=>{setPage(page-1);setOperator("");}}>Previous operators</Button>
        <span>{page} / {data.totalPages}</span>
        <Button type="button" disabled={page>=data.totalPages} onClick={()=>{setPage(page+1);setOperator("");}}>Next operators</Button>
      </div>}
    </> : <label className="block">{action === "reject" ? "Rejection reason" : "Cancellation reason (optional)"}
      <Input value={reason} required={action === "reject"} minLength={action === "reject" ? 5 : 1} maxLength={300} onChange={e=>setReason(e.target.value)}/>
    </label>}
    {error && <ErrorMessage>{error}</ErrorMessage>}
    <Button disabled={saving || (action === assignment && !operatorId)} type="submit">{saving ? "Saving…" : "Confirm decision"}</Button>
  </form>;
}
