"use client";

import { useListQuery, ListControls, ListPages } from "@/components/shared/list-controls";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LoadingButton } from "@/components/shared/loading-button";
import { EmptyState, ErrorMessage } from "@/components/shared/feedback";
import { RecyclingProgress, type SortedItem } from "@/components/shared/recycling-progress";

interface Item extends SortedItem {
  categoryId: string;
  categoryName: string;
  actualWeight?: number;
}
interface Work {
  _id: string;
  requestNumber: string;
  customerName: string;
  items: Item[];
}
interface Center {
  id: string;
  name: string;
}
async function read<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await apiFetch(path, { cache: "no-store", ...init });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error?.message || "Could not load recycling work.");
  return body;
}
function SortForm({ item, centers, busy, save }: { item: Item; centers: Center[]; busy: boolean; save: (body: object) => void; }) {
  const [error, setError] = useState("");
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const recyclableWeight = Number(data.get("recyclable"));
    const nonRecyclableWeight = Number(data.get("residual"));
    if (item.actualWeight === undefined || Math.round(recyclableWeight * 1000) + Math.round(nonRecyclableWeight * 1000) !== Math.round(item.actualWeight * 1000)) {
      setError("The two weights must add up to the collected weight.");
      return;
    }
    setError("");
    const center = data.get("center"), notes = String(data.get("notes") ?? "").trim();
    save({ recyclableWeight, nonRecyclableWeight, ...(center && { recyclingCenterId: center }), ...(notes && { notes }) });
  }
  return (
    <form onSubmit={submit} className="mt-3">
      <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2"><Label>Recyclable kg</Label><Input type="number" name="recyclable" required min="0" max={item.actualWeight} step="0.001" className="h-11 rounded-xl" /></div>
        <div className="space-y-2"><Label>Non-recyclable kg</Label><Input type="number" name="residual" required min="0" max={item.actualWeight} step="0.001" className="h-11 rounded-xl" /></div>
        <div className="space-y-2"><Label>Recycling center (optional)</Label>
          <select className="block h-11 w-full rounded-xl border border-input bg-white px-3 text-sm" name="center">
            <option value="">No center</option>
            {centers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="space-y-2"><Label>Notes (optional)</Label><Input name="notes" maxLength={500} className="h-11 rounded-xl" /></div>
        {error && <div className="sm:col-span-2"><ErrorMessage>{error}</ErrorMessage></div>}
        <div className="sm:col-span-2"><Button type="submit" className="rounded-xl">Save sorting</Button></div>
      </fieldset>
    </form>
  );
}

export default function OperatorRecyclingPage() {
  const list = useListQuery("oldest");
  const { params } = list;
  const [result, setResult] = useState<{ key: string; requests: Work[]; totalPages: number }>();
  const requests = result?.key === params ? result.requests : undefined;
  const [failure, setFailure] = useState<{ key: string; message: string }>();
  const loadError = failure?.key === params ? failure.message : "";
  const [centers, setCenters] = useState<Center[]>([]);
  const [error, setError] = useState("");
  const [centerError, setCenterError] = useState("");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, refresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    read<{ requests: Work[]; totalPages: number }>("/api/operator/recycling?" + params, { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) { setResult({ ...data, key: params }); setFailure(undefined); } })
      .catch((e) => { if (!controller.signal.aborted) setFailure({ key: params, message: e.message }); });
    return () => controller.abort();
  }, [revision, params]);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const options: Center[] = [];
      let page = 1;
      while (!controller.signal.aborted) {
        const result = await read<{ recyclingCenters: Center[]; totalPages: number }>("/api/recycling-centers?pageSize=100&page=" + page, { signal: controller.signal });
        options.push(...result.recyclingCenters);
        if (page++ >= result.totalPages) break;
      }
      if (!controller.signal.aborted) { setCenters(options); setCenterError(""); }
    }
    void load().catch(() => { if (!controller.signal.aborted) setCenterError("Center choices could not be loaded."); });
    return () => controller.abort();
  }, [revision]);
  async function save(work: Work, action: string, body: object) {
    if (busy) return;
    setBusy(work._id);
    setError("");
    setNotice("");
    try {
      await read("/api/operator/requests/" + work._id + "/" + action, { method: "PATCH", body: JSON.stringify(body) });
      setNotice(action === "complete" ? work.requestNumber + " completed." : "Sorting saved.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save recycling work.");
    } finally {
      refresh((n) => n + 1);
      setBusy("");
    }
  }
  return (
    <section className="space-y-5">
      <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">Operator workspace</p>
        <h1 className="mt-2 font-heading text-page font-bold tracking-tight text-heading">Sorting and recycling</h1>
        <p className="mt-2 max-w-3xl text-sm leading-7 text-muted-foreground sm:text-base">Record sorting outcomes for paid collected items and complete requests when processing is finished.</p>
      </div>
      <ListControls list={list} label="Request number or customer name" statuses={["PENDING", "PROCESSED"]} />
      {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{notice}</p>}
      {(error || loadError || centerError) && (
        <div className="space-y-3 rounded-2xl border border-border/80 bg-card p-5">
          <ErrorMessage>{error || loadError || centerError}</ErrorMessage>
          <Button variant="outline" className="rounded-xl" onClick={() => { setError(""); refresh((n) => n + 1); }}>Refresh</Button>
        </div>
      )}
      {!requests && !error && !loadError && <div className="space-y-3" role="status" aria-live="polite">{Array.from({length:3}).map((_,i)=><div key={i} className="h-40 animate-pulse rounded-2xl border border-border/70 bg-muted/30" />)}<span className="sr-only">Loading assigned work...</span></div>}
      {requests?.length === 0 && <EmptyState title="No paid pickups to sort" description="Assigned pickups appear here after payment is verified." />}
      {requests?.map((work) => (
        <article className="space-y-5 rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6" key={work._id}>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="font-heading text-xl font-semibold text-heading">
                <Link href={"/operator/requests/" + work._id} className="underline-offset-4 hover:underline">{work.requestNumber}</Link>
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">{work.customerName}</p>
            </div>
            <p className="text-sm text-muted-foreground">{work.items.length} item{work.items.length === 1 ? "" : "s"}</p>
          </div>
          <RecyclingProgress items={work.items} />
          <div className="space-y-4">
            {work.items.map((i) => (
              <section className="rounded-xl border border-border/70 bg-muted/10 p-4" key={i.categoryId}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-heading">{i.categoryName}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{i.actualWeight} kg collected</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${i.processingStatus === "PROCESSED" ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"}`}>{i.processingStatus === "PROCESSED" ? "Processed" : "Pending"}</span>
                </div>
                {i.processingStatus === "PROCESSED" ? (
                  <div className="mt-3 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
                    <p><span className="font-medium text-heading">Recyclable:</span> {i.recycling?.recyclableWeight} kg</p>
                    <p><span className="font-medium text-heading">Non-recyclable:</span> {i.recycling?.nonRecyclableWeight} kg</p>
                    {(i.recycling?.recyclingCenterName || i.recycling?.notes) && <p className="sm:col-span-2"><span className="font-medium text-heading">Details:</span> {[i.recycling?.recyclingCenterName, i.recycling?.notes].filter(Boolean).join(" · ")}</p>}
                  </div>
                ) : (
                  <SortForm item={i} centers={centers} busy={!!busy} save={(body) => void save(work, "recycling/" + i.categoryId, body)} />
                )}
              </section>
            ))}
          </div>
          <div className="border-t border-border/70 pt-4">
            <LoadingButton loading={busy === work._id} disabled={!!busy || !work.items.length || work.items.some((i) => i.processingStatus !== "PROCESSED")} onClick={() => void save(work, "complete", {})} className="rounded-xl">
              Complete request
            </LoadingButton>
          </div>
        </article>
      ))}
      {requests && <ListPages page={list.page} totalPages={result?.totalPages ?? 0} />}
    </section>
  );
}
