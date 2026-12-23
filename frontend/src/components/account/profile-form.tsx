"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";
import { authClient } from "@/lib/auth-client";
import { validName, validPhone } from "@/lib/account-rules";
import { ImageUploader } from "@/components/shared/image-uploader";
import { LoadingButton } from "@/components/shared/loading-button";
import { ErrorMessage } from "@/components/shared/feedback";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface Profile { name: string; email: string; phone: string; role: string; image?: string | null }

export default function ProfileForm() {
  const [saved, setSaved] = useState<Profile | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await apiFetch("/api/users/me", { cache: "no-store", signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error?.message || "Could not load your profile.");
        if (!controller.signal.aborted) setSaved(data);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Could not load your profile.");
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt]);
  return <section className="space-y-5">
    <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6">
      <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">Account</p>
      <h1 className="mt-2 font-heading text-page font-bold tracking-tight text-heading">Profile</h1>
      <p className="mt-2 max-w-3xl text-sm leading-7 text-muted-foreground sm:text-base">Manage your personal details and profile photo used across your ECOBIN workspace.</p>
    </div>
    {saved ? <Editor initial={saved} /> : error ? <div className="max-w-xl space-y-3 rounded-2xl border border-border/80 bg-card p-6">
      <ErrorMessage>{error}</ErrorMessage>
      <button type="button" className="text-sm font-medium text-primary underline-offset-4 hover:underline" onClick={() => { setError(""); setAttempt(attempt + 1); }}>Retry</button>
    </div> : <div className="max-w-2xl space-y-4 rounded-2xl border border-border/80 bg-card p-6" role="status" aria-live="polite"><div className="h-5 w-40 animate-pulse rounded bg-muted" /><div className="h-10 w-full animate-pulse rounded-xl bg-muted" /><div className="h-10 w-full animate-pulse rounded-xl bg-muted" /><div className="h-28 w-28 animate-pulse rounded-xl bg-muted" /><span className="sr-only">Loading profile...</span></div>}
  </section>;
}

function Editor({ initial }: { initial: Profile }) {
  const [profile, setProfile] = useState(initial);
  const [image, setImage] = useState(initial.image ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const { refetch } = authClient.useSession();
  const router = useRouter();
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const name = fields.get("name");
    const phone = fields.get("phone");
    setMessage("");
    if (!validName(name) || !validPhone(phone)) {
      setError("Enter a full name (2–100 characters) and phone number (7–15 digits).");
      return;
    }
    setError(""); setBusy(true);
    try {
      const response = await apiFetch("/api/users/me", { method: "PATCH", body: JSON.stringify({
        name, phone, ...(image !== (profile.image ?? null) && { image }),
      }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || "Could not save your profile.");
      setProfile(data);
      setMessage("Profile saved.");
      await refetch();
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not reach the account service.");
    } finally { setBusy(false); }
  }
  return <form onSubmit={save} className="max-w-2xl space-y-6 rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-7">
    <div className="grid gap-4 rounded-xl border border-border/70 bg-muted/20 p-4 sm:grid-cols-2">
      <div><p className="text-sm text-muted-foreground">Email</p><p className="mt-1 break-words font-medium text-heading">{profile.email}</p></div>
      <div><p className="text-sm text-muted-foreground">Role</p><p className="mt-1 font-medium text-heading">{profile.role}</p></div>
    </div>
    <fieldset disabled={busy} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2"><Label htmlFor="profile-name">Full name</Label>
          <Input id="profile-name" name="name" autoComplete="name" required minLength={2} maxLength={100} defaultValue={profile.name} className="h-11 rounded-xl" /></div>
        <div className="space-y-2"><Label htmlFor="profile-phone">Phone number</Label>
          <Input id="profile-phone" name="phone" type="tel" autoComplete="tel" required defaultValue={profile.phone} className="h-11 rounded-xl" /></div>
      </div>
      <ImageUploader purpose="avatar" value={image} onChange={setImage} />
    </fieldset>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    {message && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{message}</p>}
    <div className="flex items-center gap-3 border-t border-border/70 pt-5">
      <LoadingButton type="submit" loading={busy} className="min-h-11 rounded-xl px-5">Save changes</LoadingButton>
    </div>
  </form>;
}
