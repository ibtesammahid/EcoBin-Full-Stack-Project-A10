"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, ChevronLeft, ChevronRight, MapPin, Package, Scale, Truck } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { parseActiveAreas, parsePublicCategories, type PublicCategory, type PublicArea } from "@/lib/public-catalog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ErrorMessage, EmptyState } from "@/components/shared/feedback";
import { ImageUploader } from "@/components/shared/image-uploader";
import { cn } from "@/lib/utils";

async function catalog<T>(path: string, parse: (payload: unknown) => { items: T[]; error: string | null }, signal: AbortSignal) {
  const rows: T[] = [];
  for (let page = 1; ; page++) {
    const res = await fetch((process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000") + path + "?pageSize=50&page=" + page, { signal, cache: "no-store" });
    if (!res.ok) throw new Error("Could not load pickup options.");
    const body = await res.json();
    const parsed = parse(body);
    if (parsed.error) throw new Error(parsed.error);
    rows.push(...parsed.items);
    if (!(page < body.totalPages)) return rows;
  }
}

const steps = [
  { label: "Select materials", icon: Package },
  { label: "Quantities", icon: Scale },
  { label: "Pickup details", icon: MapPin },
  { label: "Review", icon: Check },
];
const money = (value: number) => "$" + value.toFixed(2);
interface Item { categoryId: string; weight: string; description: string; image: string }

export default function RequestPickupPage() {
  const [categories, setCategories] = useState<PublicCategory[]>([]);
  const [areas, setAreas] = useState<PublicArea[]>([]);
  const [revision, reload] = useState(0);
  const [ready, setReady] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [pickup, setPickup] = useState({ address: "", areaId: "", preferredDate: "", preferredTimeSlot: "", instructions: "" });
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<{ requestNumber: string; estimatedFee: number }>();
  const submission = useRef("");
  const locked = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([catalog("/api/categories", parsePublicCategories, controller.signal), catalog("/api/areas", parseActiveAreas, controller.signal)])
      .then(([materials, locations]) => { setCategories(materials); setAreas(locations); setReady(true); })
      .catch(() => { if (!controller.signal.aborted) setError("Could not load pickup options. Please try again."); });
    return () => controller.abort();
  }, [revision]);
  function retryOptions() {
    setError("");
    setReady(false);
    reload((n) => n + 1);
  }
  const selected = items.map((item) => ({ ...item, category: categories.find((c) => c.id === item.categoryId)! })).filter((i) => i.category);
  const subtotal = (row: (typeof selected)[number]) => Math.round(Number(row.weight) * row.category.pricePerKg * 100) / 100;
  const area = areas.find((a) => a.id === pickup.areaId);
  const total = selected.reduce((sum, i) => sum + subtotal(i), 0);
  function edit(id: string, patch: Partial<Item>) {
    setItems((current) => current.map((item) => (item.categoryId === id ? { ...item, ...patch } : item)));
  }
  async function advance(e: FormEvent) {
    e.preventDefault();
    if (locked.current) return;
    setError("");
    if (!items.length) { setError("Select at least one material."); return; }
    if (step === 1 && items.some((i) => !Number.isFinite(Number(i.weight)) || Number(i.weight) <= 0)) {
      setError("Enter a positive weight for each selected material."); return;
    }
    if (step >= 2 && (!area || !pickup.address.trim() || pickup.preferredDate <= new Date().toISOString().slice(0, 10))) {
      setError("Choose an active area, enter an address and select a future date."); return;
    }
    if (step < 3) { setStep(step + 1); return; }
    locked.current = true; setBusy(true);
    submission.current ||= crypto.randomUUID();
    try {
      const res = await apiFetch("/api/requests", { method: "POST", body: JSON.stringify({ submissionId: submission.current, pickup,
        items: items.map(({ categoryId, weight, description, image }) => ({ categoryId, estimatedWeight: Number(weight), description, image })) }) });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error?.message || "Submission failed.");
      setReceipt(body);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not submit. Retry your request."); }
    finally { locked.current = false; setBusy(false); }
  }

  if (receipt) return <section className="max-w-2xl space-y-5">
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-6 shadow-sm">
      <div className="grid size-12 place-items-center rounded-2xl bg-emerald-600 text-white"><Check aria-hidden="true" className="size-6" /></div>
      <p className="mt-4 text-sm font-semibold uppercase tracking-[0.16em] text-emerald-800">Request submitted</p>
      <h1 className="mt-2 font-heading text-page font-bold tracking-tight text-heading">Pickup requested</h1>
      <p className="mt-3 text-sm leading-7 text-muted-foreground">Your request has been saved. You can track its progress from your requests page.</p>
      <dl className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-emerald-200/80 bg-white px-4 py-3"><dt className="text-sm text-muted-foreground">Request number</dt><dd className="mt-1 font-semibold text-heading">{receipt.requestNumber}</dd></div>
        <div className="rounded-xl border border-emerald-200/80 bg-white px-4 py-3"><dt className="text-sm text-muted-foreground">Saved estimate</dt><dd className="mt-1 font-semibold text-heading">{money(receipt.estimatedFee)}</dd></div>
      </dl>
    </div>
  </section>;

  return <section className="space-y-5">
    <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6">
      <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">Customer workspace</p>
      <h1 className="mt-2 font-heading text-page font-bold tracking-tight text-heading">Request a pickup</h1>
      <p className="mt-2 max-w-3xl text-sm leading-7 text-muted-foreground sm:text-base">Choose your materials, add pickup details, and review your estimate before submitting.</p>
    </div>

    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="space-y-5">
        <ol className="grid gap-3 sm:grid-cols-4" aria-label="Pickup request progress">
          {steps.map((s, index) => {
            const Icon = s.icon;
            const state = index === step ? "current" : index < step ? "done" : "upcoming";
            return <li key={s.label} className={cn("rounded-2xl border p-4 transition-colors", state === "current" ? "border-primary/30 bg-mint/40" : state === "done" ? "border-emerald-200 bg-emerald-50/50" : "border-border/80 bg-card")}>
              <div className="flex items-center gap-3">
                <span className={cn("grid size-9 place-items-center rounded-xl text-sm font-semibold", state === "current" ? "bg-primary text-primary-foreground" : state === "done" ? "bg-emerald-600 text-white" : "bg-muted text-muted-foreground")}>
                  {state === "done" ? <Check aria-hidden="true" className="size-4" /> : <Icon aria-hidden="true" className="size-4" />}
                </span>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Step {index + 1}</p>
                  <p className={cn("text-sm font-medium", state === "upcoming" ? "text-muted-foreground" : "text-heading")}>{s.label}</p>
                </div>
              </div>
            </li>;
          })}
        </ol>

        <form onSubmit={advance} className="space-y-5 rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6">
          {step === 0 && <fieldset className="space-y-4">
            <legend className="font-heading text-xl font-semibold text-heading">Select waste categories</legend>
            <p className="text-sm leading-7 text-muted-foreground">Choose one or more active materials you want picked up.</p>
            {!ready && !error && <div className="grid gap-3 sm:grid-cols-2">{Array.from({length:4}).map((_,i)=><div key={i} className="h-24 animate-pulse rounded-xl border border-border/70 bg-muted/30" />)}</div>}
            {ready && (!categories.length || !areas.length) && <EmptyState title={!categories.length ? "No active categories available" : "No service areas available"} description={!categories.length ? "Active material categories will appear here when they are available for pickup." : "Pickup requests need an active service area. Please check back later."} />}
            {(!ready && error || (ready && (!categories.length || !areas.length))) && <Button type="button" variant="outline" onClick={retryOptions}>Reload pickup options</Button>}
            <div className="grid gap-3 sm:grid-cols-2">
              {categories.map((c) => {
                const checked = items.some((i) => i.categoryId === c.id);
                return <label key={c.id} className={cn("flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors", checked ? "border-primary/30 bg-mint/30 ring-1 ring-primary/10" : "border-border/80 bg-white hover:bg-muted/20")}>
                  <input type="checkbox" className="mt-1 size-4 accent-[var(--primary)]" checked={checked} onChange={(e) => setItems(e.target.checked ? [...items, { categoryId: c.id, weight: "", description: "", image: "" }] : items.filter((i) => i.categoryId !== c.id))} />
                  <span className="min-w-0">
                    <span className="block font-medium text-heading">{c.name}</span>
                    <span className="mt-1 block text-sm text-muted-foreground">{money(c.pricePerKg)}/kg</span>
                  </span>
                </label>;
              })}
            </div>
          </fieldset>}

          {step === 1 && <div className="space-y-4">
            <div>
              <h2 className="font-heading text-xl font-semibold text-heading">Estimated quantities</h2>
              <p className="mt-1 text-sm leading-7 text-muted-foreground">Enter an estimated weight for each selected material. You can add notes or an image if helpful.</p>
            </div>
            {selected.map((i) => <fieldset key={i.categoryId} className="space-y-4 rounded-xl border border-border/80 bg-muted/10 p-4 sm:p-5">
              <legend className="px-1 font-semibold text-heading">{i.category.name}</legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2"><Label htmlFor={`weight-${i.categoryId}`}>Estimated weight (kg)</Label><Input id={`weight-${i.categoryId}`} type="number" required min="0" step="any" value={i.weight} onChange={(e) => edit(i.categoryId, { weight: e.target.value })} placeholder="e.g. 2.5" /></div>
                <div className="space-y-2"><Label htmlFor={`desc-${i.categoryId}`}>Notes (optional)</Label><Input id={`desc-${i.categoryId}`} maxLength={1000} value={i.description} onChange={(e) => edit(i.categoryId, { description: e.target.value })} placeholder="Any details for the operator" /></div>
              </div>
              <ImageUploader purpose="waste" value={i.image || null} onChange={(url) => edit(i.categoryId, { image: url ?? "" })} />
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-sm">
                <span className="text-muted-foreground">{money(i.category.pricePerKg)}/kg</span>
                <span className="font-medium text-heading">Subtotal: {money(subtotal(i))}</span>
              </div>
            </fieldset>)}
          </div>}

          {step === 2 && <div className="space-y-4">
            <div>
              <h2 className="font-heading text-xl font-semibold text-heading">Pickup details</h2>
              <p className="mt-1 text-sm leading-7 text-muted-foreground">Confirm where and when the operator should collect your materials.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2"><Label htmlFor="pickup-address">Pickup address</Label><Input id="pickup-address" required maxLength={1000} value={pickup.address} onChange={(e) => setPickup({ ...pickup, address: e.target.value })} placeholder="House, street, area details" /></div>
              <div className="space-y-2"><Label htmlFor="pickup-area">Service area</Label>
                <select id="pickup-area" required value={pickup.areaId} onChange={(e) => setPickup({ ...pickup, areaId: e.target.value })} className="block h-10 w-full rounded-xl border border-input bg-white px-3 text-sm">
                  <option value="">Choose area</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.name} - {a.city}</option>)}
                </select>
              </div>
              <div className="space-y-2"><Label htmlFor="pickup-date">Pickup date</Label><Input id="pickup-date" type="date" required value={pickup.preferredDate} onChange={(e) => setPickup({ ...pickup, preferredDate: e.target.value })} /></div>
              <div className="space-y-2"><Label htmlFor="pickup-slot">Time slot</Label>
                <select id="pickup-slot" required value={pickup.preferredTimeSlot} onChange={(e) => setPickup({ ...pickup, preferredTimeSlot: e.target.value })} className="block h-10 w-full rounded-xl border border-input bg-white px-3 text-sm">
                  <option value="">Choose slot</option>{["Morning", "Afternoon", "Evening"].map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div className="space-y-2 sm:col-span-2"><Label htmlFor="pickup-instructions">Instructions (optional)</Label><Input id="pickup-instructions" maxLength={1000} value={pickup.instructions} onChange={(e) => setPickup({ ...pickup, instructions: e.target.value })} placeholder="Gate code, landmark, or handling note" /></div>
            </div>
          </div>}

          {step === 3 && <div className="space-y-4">
            <div>
              <h2 className="font-heading text-xl font-semibold text-heading">Review your request</h2>
              <p className="mt-1 text-sm leading-7 text-muted-foreground">Check the details below before submitting. The final fee is confirmed after weighing.</p>
            </div>
            <div className="space-y-3">
              {selected.map((i) => <div key={i.categoryId} className="flex flex-col gap-2 rounded-xl border border-border/70 bg-muted/10 p-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="font-medium text-heading">{i.category.name}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{i.weight} kg × {money(i.category.pricePerKg)}/kg</p>
                  {i.description && <p className="mt-1 text-sm text-muted-foreground">{i.description}</p>}
                  {i.image && <a href={i.image} className="mt-2 inline-flex text-sm font-medium text-primary underline-offset-4 hover:underline" target="_blank" rel="noreferrer">View image</a>}
                </div>
                <p className="font-semibold text-heading">{money(subtotal(i))}</p>
              </div>)}
            </div>
            <div className="rounded-xl border border-border/70 bg-white p-4">
              <p className="text-sm font-medium text-heading">Pickup</p>
              <p className="mt-2 text-sm text-muted-foreground">{pickup.address}</p>
              <p className="text-sm text-muted-foreground">{area?.name} · {area?.city}</p>
              <p className="mt-2 text-sm text-muted-foreground">{pickup.preferredDate} · {pickup.preferredTimeSlot}</p>
              {pickup.instructions && <p className="mt-2 text-sm text-muted-foreground">{pickup.instructions}</p>}
            </div>
            <div className="flex items-center justify-between rounded-xl border border-primary/15 bg-mint/30 px-4 py-3">
              <span className="font-medium text-heading">Estimated total</span>
              <span className="font-heading text-xl font-semibold text-heading">{money(total)}</span>
            </div>
          </div>}

          {error && <ErrorMessage>{error}</ErrorMessage>}
          <div className="flex flex-col-reverse gap-3 border-t border-border/70 pt-5 sm:flex-row sm:justify-between">
            <div>{step > 0 && <Button type="button" variant="outline" className="w-full rounded-xl sm:w-auto" disabled={busy} onClick={() => { setStep(step - 1); setError(""); }}><ChevronLeft aria-hidden="true" className="size-4" /> Back</Button>}</div>
            <Button type="submit" className="min-h-11 w-full rounded-xl sm:w-auto" disabled={busy || !ready || !areas.length || !categories.length}>
              {busy ? "Submitting..." : step === 3 ? "Submit request" : <>Continue <ChevronRight aria-hidden="true" className="size-4" /></>}
            </Button>
          </div>
        </form>
      </div>

      <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
        <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02]">
          <p className="text-sm font-semibold text-heading">Request summary</p>
          <div className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3"><span className="text-muted-foreground">Selected materials</span><span className="font-medium text-heading">{items.length}</span></div>
            <div className="flex items-center justify-between gap-3"><span className="text-muted-foreground">Service area</span><span className="max-w-[10rem] truncate text-right font-medium text-heading">{area ? area.name : "Not selected"}</span></div>
            <div className="flex items-center justify-between gap-3"><span className="text-muted-foreground">Preferred date</span><span className="font-medium text-heading">{pickup.preferredDate || "Not selected"}</span></div>
          </div>
          <div className="mt-4 border-t border-border/70 pt-4">
            <div className="flex items-center justify-between gap-3"><span className="text-sm text-muted-foreground">Estimated total</span><span className="font-heading text-lg font-semibold text-heading">{money(total)}</span></div>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">Final fee is confirmed after actual weighing.</p>
          </div>
        </div>
        <div className="rounded-2xl border border-border/80 bg-mint/20 p-5">
          <div className="flex items-start gap-3">
            <Truck aria-hidden="true" className="mt-0.5 size-5 text-primary" />
            <div>
              <p className="text-sm font-semibold text-heading">Before you submit</p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">Make sure the address is inside an active service area and the materials match your selected categories.</p>
            </div>
          </div>
        </div>
      </aside>
    </div>
  </section>;
}
