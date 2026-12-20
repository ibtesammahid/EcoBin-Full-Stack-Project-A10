"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ErrorMessage } from "@/components/shared/feedback";
import { LoadingButton } from "@/components/shared/loading-button";
import { Logo } from "@/components/shared/logo";
import { authClient } from "@/lib/auth-client";
import { dashboardPath } from "@/lib/dashboard-path";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, validName, validPhone } from "@/lib/account-rules";

interface Fields {
  name: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
}

function Field({ label, registration, error, type = "text", autoComplete }: {
  label: string;
  registration: UseFormRegisterReturn;
  error?: string;
  type?: string;
  autoComplete: string;
}) {
  const id = registration.name;
  return <div className="space-y-1.5">
    <Label htmlFor={id}>{label}</Label>
    <Input {...registration} id={id} type={type} autoComplete={autoComplete} className="h-11"
      aria-invalid={!!error} aria-describedby={error ? id + "-error" : undefined} />
    {error && <ErrorMessage id={id + "-error"}>{error}</ErrorMessage>}
  </div>;
}

export function AccountPanel({ mode }: { mode: "register" | "login" }) {
  const { data, isPending, refetch } = authClient.useSession();
  const signup = mode === "register";
  const submitting = useRef(false);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const oauthError = useSearchParams().has("error");
  const { register, handleSubmit, getValues, reset, formState: { errors, isSubmitting } } = useForm<Fields>({
    shouldUnregister: true,
  });
  const user = data?.user;
  const needsPhone = !!user && !user.phone;
  const router = useRouter();
  useEffect(() => {
    if (isPending || !user || user.isActive !== true || !user.phone) return;
    const destination = dashboardPath(user.role);
    if (destination !== "/login") router.replace(destination);
  }, [isPending, router, user]);
  const phone = () => <Field label="Phone number" autoComplete="tel" type="tel" error={errors.phone?.message}
    registration={register("phone", { validate: value => validPhone(value) || "Enter a phone number with 7 to 15 digits." })} />;
  async function submit(fields: Fields) {
    if (submitting.current || busy) return;
    submitting.current = true;
    setMessage("");
    try {
      let result;
      if (needsPhone) {
        result = await authClient.updateUser({ phone: fields.phone });
      } else if (signup) {
        result = await authClient.$fetch("/sign-up/email", { method: "POST", body: fields });
      } else {
        result = await authClient.signIn.email({ email: fields.email, password: fields.password });
      }
      if (result.error) {
        setMessage(result.error.message || "Could not complete the request.");
        return;
      }
      reset();
      await refetch();
    } catch {
      setMessage("Could not reach the account service. Try again.");
    } finally {
      submitting.current = false;
    }
  }

  async function accountAction() {
    setMessage("");
    setBusy(true);
    try {
      const result = user ? await authClient.signOut() : await authClient.signIn.social({
        provider: "google", callbackURL: "/login", errorCallbackURL: "/login?error=oauth",
      });
      if (result.error) setMessage(result.error.message || "Could not complete the request.");
      else if (user) { reset(); await refetch(); }
    } catch {
      setMessage("Could not reach the account service. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const heading = user ? (needsPhone ? "Add your phone number" : "Your account") : (signup ? "Create an account" : "Log in");
  return <main className="mx-auto grid min-h-svh w-full max-w-lg content-center px-gutter py-10">
    <section className="space-y-6 rounded-2xl border bg-card p-6 text-card-foreground shadow-sm sm:p-9">
      <Link href="/" aria-label="ECOBIN home"><Logo /></Link>
      {isPending ? <p role="status">Checking your session…</p> : <>
        <h1 className="text-3xl font-semibold text-heading">{heading}</h1>
        {user && <p>Signed in as {user.name} · {user.role}</p>}
        {(!user || needsPhone) && <form className="space-y-4" noValidate onSubmit={event => void handleSubmit(submit)(event)}>
          {!user && signup && <Field label="Full name" autoComplete="name" error={errors.name?.message}
            registration={register("name", { validate: v => validName(v) || "Enter your full name (2 to 100 characters)." })} />}
          {!user && <Field label="Email" type="email" autoComplete="email" error={errors.email?.message}
            registration={register("email", { required: "Enter your email.", pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Enter a valid email." } })} />}
          {(needsPhone || signup) && phone()}
          {!user && <>
            <Field label="Password" type={visible ? "text" : "password"} autoComplete={signup ? "new-password" : "current-password"}
              error={errors.password?.message} registration={register("password", { required: "Enter your password.",
                ...(signup && { minLength: { value: MIN_PASSWORD_LENGTH, message: "Use at least 8 characters." },
                  maxLength: { value: MAX_PASSWORD_LENGTH, message: "Use at most 128 characters." } }) })} />
            {signup && <Field label="Confirm password" type={visible ? "text" : "password"} autoComplete="new-password"
              error={errors.confirmPassword?.message} registration={register("confirmPassword", {
                validate: value => value === getValues("password") || "Passwords must match.",
              })} />}
            <Button variant="ghost" type="button" aria-pressed={visible} onClick={() => setVisible(!visible)}>
              {visible ? "Hide password" : "Show password"}
            </Button>
          </>}
          <LoadingButton className="h-11 w-full" type="submit" loading={isSubmitting} disabled={busy}>
            {needsPhone ? "Save phone number" : heading}
          </LoadingButton>
        </form>}
        {(message || (oauthError && !user)) && <ErrorMessage>{message || "Google sign-in did not complete. Try again."}</ErrorMessage>}
        <LoadingButton className="h-11 w-full" type="button" variant="outline" loading={busy} disabled={isSubmitting} onClick={accountAction}>
          {user ? "Log out" : "Continue with Google"}
        </LoadingButton>
        {!user && <Link className="block text-center text-sm font-medium text-primary underline" href={signup ? "/login" : "/register"}>
          {signup ? "Already registered? Log in" : "Create an account"}
        </Link>}
      </>}
    </section>
  </main>;
}
