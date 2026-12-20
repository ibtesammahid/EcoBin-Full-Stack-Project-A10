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
  return <section className="max-w-xl space-y-5">
    <h1 className="text-page font-bold">Profile</h1>
    {saved ? <Editor initial={saved} /> : error ? <>
      <ErrorMessage>{error}</ErrorMessage>
      <button type="button" className="underline" onClick={() => { setError(""); setAttempt(attempt + 1); }}>Retry</button>
    </> : <p role="status">Loading profile…</p>}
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
  return <form onSubmit={save} className="space-y-5 rounded-xl border bg-card p-5 sm:p-7">
    <p className="break-words text-sm">{profile.email} · {profile.role}</p>
    <fieldset disabled={busy} className="space-y-5">
      <div className="space-y-2"><Label htmlFor="profile-name">Full name</Label>
        <Input id="profile-name" name="name" autoComplete="name" required minLength={2} maxLength={100} defaultValue={profile.name} /></div>
      <div className="space-y-2"><Label htmlFor="profile-phone">Phone number</Label>
        <Input id="profile-phone" name="phone" type="tel" autoComplete="tel" required defaultValue={profile.phone} /></div>
      <ImageUploader purpose="avatar" value={image} onChange={setImage} />
    </fieldset>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    {message && <p role="status">{message}</p>}
    <LoadingButton type="submit" loading={busy}>Save changes</LoadingButton>
  </form>;
}
