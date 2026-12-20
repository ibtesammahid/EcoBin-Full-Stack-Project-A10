"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/api-client";
import { parseActiveAreas, parsePublicCategories, type PublicCategory, type PublicArea } from "@/lib/public-catalog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorMessage } from "@/components/shared/feedback";
import { ImageUploader } from "@/components/shared/image-uploader";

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

const steps = ["Select materials", "Quantities", "Pickup details", "Review"];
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
    reload(n => n + 1);
  }
  const selected = items.map(item => ({ ...item, category: categories.find(c => c.id === item.categoryId)! }));
  const subtotal = (row: typeof selected[number]) => Math.round(Number(row.weight) * row.category.pricePerKg * 100) / 100;
  const area = areas.find(a => a.id === pickup.areaId);
  function edit(id: string, patch: Partial<Item>) {
    setItems(current => current.map(item => item.categoryId === id ? { ...item, ...patch } : item));
  }
  async function advance(e: FormEvent) {
    e.preventDefault();
    if (locked.current) return;
    setError("");
    if (!items.length) { setError("Select at least one material."); return; }
    if (step === 1 && items.some(i => !Number.isFinite(Number(i.weight)) || Number(i.weight) <= 0)) {
      setError("Enter a positive weight for each selected material."); return;
    }
    if (step >= 2 && (!area || !pickup.address.trim() || pickup.preferredDate <= new Date().toISOString().slice(0,10))) {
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
  if (receipt) return <section role="status"><h1 className="text-page font-bold">Pickup requested</h1><p>Request {receipt.requestNumber}</p><p>Saved estimate: {money(receipt.estimatedFee)}</p></section>;
  return <section className="max-w-2xl space-y-5"><h1 className="text-page font-bold">Request a pickup</h1>
    <p aria-live="polite">Step {step + 1} of 4 · {steps[step]}</p>
    <form onSubmit={advance} className="space-y-5 rounded-xl border bg-card p-4 sm:p-6">
      {step === 0 && <fieldset className="grid gap-3"><legend>Select waste categories</legend>
        {ready && (!categories.length || !areas.length) && <p role="status">{!categories.length ? "No active categories are available for pickup." : "No service areas are available for pickup."}</p>}
        {(!ready && error || ready && (!categories.length || !areas.length)) && <Button type="button" variant="outline" onClick={retryOptions}>Reload pickup options</Button>}
        {!ready && !error && <p role="status">Loading options…</p>}
        {categories.map(c => <label key={c.id}><input type="checkbox" checked={items.some(i => i.categoryId === c.id)} onChange={e => setItems(e.target.checked ? [...items, { categoryId: c.id, weight: "", description: "", image: "" }] : items.filter(i => i.categoryId !== c.id))} /> {c.name} · {money(c.pricePerKg)}/kg</label>)}
      </fieldset>}
      {step === 1 && selected.map(i => <fieldset key={i.categoryId} className="grid gap-3"><legend className="font-semibold">{i.category.name}</legend>
        <label>Estimated kg<Input type="number" required min="0" step="any" value={i.weight} onChange={e => edit(i.categoryId,{weight:e.target.value})} /></label>
        <label>Notes (optional)<Input maxLength={1000} value={i.description} onChange={e => edit(i.categoryId,{description:e.target.value})} /></label>
        <ImageUploader purpose="waste" value={i.image || null} onChange={url => edit(i.categoryId, { image: url ?? "" })} />
        <p>{money(i.category.pricePerKg)}/kg · Subtotal {money(subtotal(i))}</p>
      </fieldset>)}
      {step === 2 && <div className="grid gap-3">
        <label>Pickup address<Input required maxLength={1000} value={pickup.address} onChange={e => setPickup({...pickup,address:e.target.value})} /></label>
        <label>Service area <select required value={pickup.areaId} onChange={e => setPickup({...pickup,areaId:e.target.value})}><option value="">Choose area</option>{areas.map(a => <option key={a.id} value={a.id}>{a.name} · {a.city}</option>)}</select></label>
        <label>Pickup date<Input type="date" required value={pickup.preferredDate} onChange={e => setPickup({...pickup,preferredDate:e.target.value})} /></label>
        <label>Time slot <select required value={pickup.preferredTimeSlot} onChange={e => setPickup({...pickup,preferredTimeSlot:e.target.value})}><option value="">Choose slot</option>{["Morning","Afternoon","Evening"].map(s => <option key={s}>{s}</option>)}</select></label>
        <label>Instructions (optional)<Input maxLength={1000} value={pickup.instructions} onChange={e => setPickup({...pickup,instructions:e.target.value})} /></label>
      </div>}
      {step === 3 && <div className="space-y-3">{selected.map(i => <p key={i.categoryId}>{i.category.name} · {i.weight} kg × {money(i.category.pricePerKg)}/kg = {money(subtotal(i))} {i.description} {i.image && <a href={i.image} className="underline" target="_blank" rel="noreferrer">View image</a>}</p>)}
        <strong>Estimated total: {money(selected.reduce((sum,i) => sum+subtotal(i),0))}</strong>
        <p>{pickup.address} · {area?.name} · {area?.city}</p><p>{pickup.preferredDate} · {pickup.preferredTimeSlot}</p><p>{pickup.instructions}</p></div>}
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <div className="flex gap-3">{step > 0 && <Button type="button" variant="outline" disabled={busy} onClick={() => { setStep(step-1); setError(""); }}>Back</Button>}
        <Button type="submit" disabled={busy || !ready || !areas.length || !categories.length}>{busy ? "Submitting…" : step === 3 ? "Submit request" : "Continue"}</Button></div>
    </form></section>;
}
