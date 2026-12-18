"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ErrorMessage } from "./feedback";

const labels = { avatar: "Avatar", category: "Category image", operatorAvatar: "Operator avatar", waste: "Waste image", proof: "Collection proof" };
const formats = ["image/jpeg", "image/png", "image/webp"];

interface ImageUploaderProps {
  purpose: keyof typeof labels;
  value: string | null;
  onChange: (url: string | null) => void;
  disabled?: boolean;
}

export function ImageUploader({ purpose, value, onChange, disabled }: ImageUploaderProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const active = useRef<AbortController | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => {
    input.current?.setCustomValidity(error || (busy ? "Wait for the upload to finish." : ""));
  }, [busy, error]);

  async function upload(selected: File) {
    setError("");
    if (!formats.includes(selected.type) || !selected.size || selected.size > 5 * 1024 * 1024) {
      setError("Choose a JPEG, PNG or WebP file up to 5 MiB.");
      setFile(null);
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    setFile(selected);
    setPreview(URL.createObjectURL(selected));
    setBusy(true);
    try {
      const endpoint = purpose === "category" || purpose === "operatorAvatar" ? "/api/uploads/imgbb" : "/api/uploads/image";
      const response = await apiFetch(endpoint, {
        method: "POST", headers: { "Content-Type": selected.type }, body: selected, signal: controller.signal,
      });
      const result = await response.json();
      if (!response.ok || !result.url) throw new Error(result.error?.message || "Could not upload the image.");
      if (!controller.signal.aborted) {
        onChange(result.url);
        setFile(null);
        setPreview("");
        if (input.current) input.current.value = "";
      }
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Upload failed. Please retry.");
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  const src = file ? preview : value;
  return <div className="space-y-2">
    <Label htmlFor={id}>{labels[purpose]} {purpose !== "category" && "(optional)"}</Label>
    {src && <Image unoptimized src={src} alt={labels[purpose] + " preview"} width={112} height={112} className="size-28 rounded-lg border object-cover" />}
    <p id={id + "-hint"} className="text-sm text-muted-foreground">JPEG, PNG or WebP, up to 5 MiB.</p>
    <input id={id} ref={input} type="file" accept={formats.join(",")} disabled={disabled}
      aria-disabled={busy || disabled} required={purpose === "category" && !value} aria-invalid={!!error}
      aria-describedby={id + "-hint"} className="block w-full text-sm file:mr-3 file:rounded-md file:border file:px-3 file:py-2"
      onClick={e => { if (busy) e.preventDefault(); }}
      onChange={e => { const selected = e.target.files?.[0]; if (selected && !busy) void upload(selected); }} />
    {busy && <p role="status">Uploading image…</p>}
    {error && <ErrorMessage>{error}</ErrorMessage>}
    {file && error && <Button type="button" variant="outline" disabled={disabled} onClick={() => upload(file)}>Retry upload</Button>}
    {!busy && (error || value) && <Button type="button" variant="ghost" disabled={disabled} onClick={() => {
      if (!error) onChange(null);
      setError(""); setFile(null); setPreview("");
      if (input.current) input.current.value = "";
    }}>{error ? "Discard selection" : "Remove image"}</Button>}
  </div>;
}
