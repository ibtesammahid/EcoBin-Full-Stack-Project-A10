"use client";

import { useState, type FormEvent } from "react";
import { ErrorMessage } from "@/components/shared/feedback";
import { ImageUploader } from "@/components/shared/image-uploader";
import { LoadingButton } from "@/components/shared/loading-button";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api-client";

interface Props {
  path: string;
  scheduling: boolean;
  items: { categoryId: string; categoryName: string; estimatedWeight: number }[];
  pickup: { preferredDate: string; preferredTimeSlot: string };
  onRefresh: (error: string) => void;
}

export function OperatorPickupForm({path, scheduling, items, pickup, onRefresh}: Props) {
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
      ? {confirmedDate: fields.get("confirmedDate"), timeSlot: fields.get("timeSlot")}
      : {items: items.map(item => ({categoryId: item.categoryId, actualWeight: Number(fields.get(item.categoryId))})),
          ...(notes && {notes}), ...(proof && {proofImage: proof})};
    setBusy(true);
    setError("");
    try {
      const response = await apiFetch(path + (scheduling ? "/schedule" : "/collect"), {method:"PATCH", body:JSON.stringify(body)});
      if (!response.ok) {
        const message = (await response.json()).error?.message || "Could not update pickup.";
        if ([403,404,409].includes(response.status)) { onRefresh(message); return; }
        throw new Error(message);
      }
      onRefresh("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update pickup.");
    } finally {
      setBusy(false);
    }
  }

  return <form className="space-y-4 rounded-xl border bg-card p-5" onSubmit={submit}>
    <h2 className="text-xl font-semibold">{scheduling ? "Confirm pickup schedule" : "Record collection"}</h2>
    <fieldset disabled={busy} className="grid gap-4">
      {scheduling ? <>
        <label>Confirmed date<Input required type="date" name="confirmedDate" min={tomorrow}
          defaultValue={pickup.preferredDate >= tomorrow ? pickup.preferredDate : ""}/></label>
        <label>Time slot <select required name="timeSlot" defaultValue={pickup.preferredTimeSlot}>
          {["Morning","Afternoon","Evening"].map(slot=><option key={slot}>{slot}</option>)}
        </select></label>
      </> : <>
        {items.map(item=><label key={item.categoryId}>{item.categoryName} · actual kg (estimated {item.estimatedWeight} kg)
          <Input required type="number" name={item.categoryId} min="0.001" step="0.001" max="10000"/>
        </label>)}
        <label>Collection notes (optional)<Input name="notes" maxLength={500}/></label>
        <ImageUploader purpose="proof" value={proof} onChange={setProof} disabled={busy}/>
      </>}
    </fieldset>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    <LoadingButton type="submit" loading={busy}>{scheduling ? "Confirm schedule" : "Confirm collection"}</LoadingButton>
  </form>;
}
