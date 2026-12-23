"use client";

import { useState, type FormEvent } from "react";
import { ErrorMessage } from "@/components/shared/feedback";
import { ImageUploader } from "@/components/shared/image-uploader";
import { LoadingButton } from "@/components/shared/loading-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api-client";

interface Props {
  path: string;
  scheduling: boolean;
  items: { categoryId: string; categoryName: string; estimatedWeight: number }[];
  pickup: { preferredDate: string; preferredTimeSlot: string };
  onRefresh: (error: string) => void;
}

export function OperatorPickupForm({ path, scheduling, items, pickup, onRefresh }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [proof, setProof] = useState<string | null>(null);
  const [tomorrow] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const notes = String(fields.get("notes") ?? "").trim();
    const body = scheduling
      ? { confirmedDate: fields.get("confirmedDate"), timeSlot: fields.get("timeSlot") }
      : {
          items: items.map((item) => ({ categoryId: item.categoryId, actualWeight: Number(fields.get(item.categoryId)) })),
          ...(notes && { notes }),
          ...(proof && { proofImage: proof }),
        };
    setBusy(true);
    setError("");
    try {
      const response = await apiFetch(path + (scheduling ? "/schedule" : "/collect"), { method: "PATCH", body: JSON.stringify(body) });
      if (!response.ok) {
        const message = (await response.json()).error?.message || "Could not update pickup.";
        if ([403, 404, 409].includes(response.status)) { onRefresh(message); return; }
        throw new Error(message);
      }
      onRefresh("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update pickup.");
    } finally {
      setBusy(false);
    }
  }

  return <form className="space-y-5 rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6" onSubmit={submit}>
    <div>
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">Operator action</p>
      <h2 className="mt-2 font-heading text-xl font-semibold text-heading">{scheduling ? "Confirm pickup schedule" : "Record collection"}</h2>
      <p className="mt-1 text-sm leading-7 text-muted-foreground">{scheduling ? "Set the confirmed pickup date and time slot for this request." : "Record actual collected weights and optional proof/notes for this pickup."}</p>
    </div>
    <fieldset disabled={busy} className="grid gap-4">
      {scheduling ? <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2"><Label htmlFor="confirmedDate">Confirmed date</Label><Input id="confirmedDate" required type="date" name="confirmedDate" min={tomorrow} defaultValue={pickup.preferredDate >= tomorrow ? pickup.preferredDate : ""} className="h-11 rounded-xl" /></div>
        <div className="space-y-2"><Label htmlFor="timeSlot">Time slot</Label>
          <select id="timeSlot" required name="timeSlot" defaultValue={pickup.preferredTimeSlot} className="block h-11 w-full rounded-xl border border-input bg-white px-3 text-sm">
            {["Morning", "Afternoon", "Evening"].map((slot) => <option key={slot}>{slot}</option>)}
          </select>
        </div>
      </div> : <>
        <div className="space-y-4">
          {items.map((item) => <div key={item.categoryId} className="space-y-2 rounded-xl border border-border/70 bg-muted/10 p-4">
            <Label htmlFor={item.categoryId}>{item.categoryName}</Label>
            <p className="text-xs text-muted-foreground">Estimated: {item.estimatedWeight} kg</p>
            <Input id={item.categoryId} required type="number" name={item.categoryId} min="0.001" step="0.001" max="10000" placeholder="Actual weight in kg" className="h-11 rounded-xl" />
          </div>)}
        </div>
        <div className="space-y-2"><Label htmlFor="collection-notes">Collection notes (optional)</Label><Input id="collection-notes" name="notes" maxLength={500} className="h-11 rounded-xl" placeholder="Optional note about the collection" /></div>
        <ImageUploader purpose="proof" value={proof} onChange={setProof} disabled={busy} />
      </>}
    </fieldset>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    <LoadingButton type="submit" loading={busy} className="min-h-11 rounded-xl">{scheduling ? "Confirm schedule" : "Confirm collection"}</LoadingButton>
  </form>;
}
