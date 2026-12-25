"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";
import { Eye, EyeOff, Lock, Mail, Phone, UserRound } from "lucide-react";
import { AuthLayout } from "@/components/account/auth-layout";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ErrorMessage } from "@/components/shared/feedback";
import { LoadingButton } from "@/components/shared/loading-button";
import { Logo } from "@/components/shared/logo";
import { isSigningOut, useLogout } from "@/lib/use-logout";
import { authClient, freshSession } from "@/lib/auth-client";
import { dashboardPath } from "@/lib/dashboard-path";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, validName, validPhone } from "@/lib/account-rules";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

interface Fields {
  name: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4">
      <path fill="#4285F4" d="M21.805 10.023h-9.79v3.955h5.627c-.243 1.304-.975 2.41-2.075 3.152v2.62h3.357c1.965-1.81 3.098-4.478 3.098-7.645 0-.737-.066-1.446-.217-2.082Z" />
      <path fill="#34A853" d="M12.015 22c2.82 0 5.184-.935 6.912-2.53l-3.357-2.62c-.93.624-2.12.993-3.555.993-2.734 0-5.05-1.846-5.876-4.326H2.67v2.705A9.998 9.998 0 0 0 12.015 22Z" />
      <path fill="#FBBC05" d="M6.139 13.517A6.01 6.01 0 0 1 5.825 12c0-.527.091-1.037.314-1.517V7.778H2.67A9.998 9.998 0 0 0 2 12c0 1.614.386 3.141 1.072 4.497l3.067-2.98Z" />
      <path fill="#EA4335" d="M12.015 5.958c1.533 0 2.91.527 3.992 1.561l2.996-2.996C17.193 2.793 14.83 1.75 12.015 1.75A9.998 9.998 0 0 0 2.67 7.778l3.469 2.705c.826-2.48 3.142-4.525 5.876-4.525Z" />
    </svg>
  );
}

function Field({
  label,
  registration,
  error,
  type = "text",
  autoComplete,
  icon: Icon,
  trailing,
}: {
  label: string;
  registration: UseFormRegisterReturn;
  error?: string;
  type?: string;
  autoComplete: string;
  icon: typeof Mail;
  trailing?: ReactNode;
}) {
  const id = registration.name;
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-sm font-medium text-heading">{label}</Label>
      <div className="relative">
        <Icon aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          {...registration}
          id={id}
          type={type}
          autoComplete={autoComplete}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn(
            "h-11 rounded-xl border-border bg-white pl-10 pr-4 text-base shadow-none transition-[border-color,box-shadow,background-color] sm:text-sm",
            "placeholder:text-muted-foreground/80 hover:border-primary/30 focus-visible:ring-primary/20",
            trailing && "pr-11",
            error && "border-destructive/60 focus-visible:ring-destructive/15"
          )}
        />
        {trailing}
      </div>
      {error && <ErrorMessage id={`${id}-error`}>{error}</ErrorMessage>}
    </div>
  );
}


export function AccountPanel({ mode }: { mode: "register" | "login" }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof freshSession>>>();
  const isPending = data === undefined;
  const { logout, loggingOut, logoutError } = useLogout(mode === "login" ? "/login" : "/register");
  const signup = mode === "register";
  const submitting = useRef(false);
  const [visible, setVisible] = useState(false);
  const [googlePending, setGooglePending] = useState(false);
  const busy = googlePending || loggingOut;
  const [message, setMessage] = useState("");
  const oauthError = useSearchParams().has("error");
  const { register, handleSubmit, getValues, reset, formState: { errors, isSubmitting } } = useForm<Fields>({
    shouldUnregister: true,
  });
  const user = data?.user;
  const needsPhone = !!user && !user.phone;
  const router = useRouter();

  const acceptSession = useCallback((session: Awaited<ReturnType<typeof freshSession>>) => {
    if (isSigningOut()) return;
    const account = session?.user;
    const destination = dashboardPath(account?.role);
    if (account?.isActive === true && account.phone && destination !== "/login") {
      router.replace(destination);
      return;
    }
    setData(session);
  }, [router]);

  useEffect(() => {
    let current = true;
    freshSession().then(session => {
      if (current) acceptSession(session);
    }).catch(() => {
      if (!current) return;
      setData(null);
      setMessage("Could not verify your session. Please try again.");
    });
    return () => { current = false; };
  }, [acceptSession]);

  const phone = () => (
    <Field
      label="Phone number"
      autoComplete="tel"
      type="tel"
      icon={Phone}
      error={errors.phone?.message}
      registration={register("phone", { validate: (value) => validPhone(value) || "Enter a phone number with 7 to 15 digits." })}
    />
  );

  async function submit(fields: Fields) {
    if (submitting.current || busy || isSigningOut()) return;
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
      const session = await freshSession();
      if (!session || (user ? session.user.id !== user.id : session.user.email.toLowerCase() !== fields.email.trim().toLowerCase())) {
        setMessage("Could not verify your account. Please try again.");
        return;
      }
      reset();
      acceptSession(session);
    } catch {
      setMessage("Could not reach the account service. Try again.");
    } finally {
      submitting.current = false;
    }
  }

  async function accountAction() {
    setMessage("");
    if (user) return logout();
    setGooglePending(true);
    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: "/login",
        errorCallbackURL: "/login?error=oauth",
      });
      if (result.error) setMessage(result.error.message || "Could not complete the request.");
    } catch {
      setMessage("Could not reach the account service. Try again.");
    } finally {
      setGooglePending(false);
    }
  }

  const heading = user ? (needsPhone ? "Add your phone number" : "Your account") : signup ? "Create Your Account" : "Welcome Back";
  const intro = user
    ? needsPhone
      ? "Add a phone number to finish setting up your account."
      : "You are signed in to ECOBIN."
    : signup
      ? "Join ECOBIN to schedule pickups and track responsible recycling."
      : "Sign in to manage pickups, track requests, and stay connected.";

  const passwordToggle = !user ? (
    <button
      type="button"
      aria-label={visible ? "Hide password" : "Show password"}
      aria-pressed={visible}
      onClick={() => setVisible(!visible)}
      className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {visible ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
    </button>
  ) : undefined;

  const formContent = (
    <div className="space-y-7">
      <div className="space-y-5">
        <Link
          href="/"
          aria-label="ECOBIN home"
          className="inline-flex rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <Logo />
        </Link>
        <div className="space-y-2">
          {isPending ? (
            <p role="status" aria-live="polite" className="text-sm font-medium text-muted-foreground">Checking your session...</p>
          ) : (
            <>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
                {user ? "Account" : signup ? "Get started" : "Account access"}
              </p>
              <h1 className="font-heading text-3xl font-bold tracking-tight text-heading sm:text-4xl">{heading}</h1>
              <p className="text-sm leading-7 text-muted-foreground sm:text-base">{intro}</p>
            </>
          )}
        </div>
      </div>

      {!isPending && (
        <>
          {user && <p className="rounded-xl border border-border bg-mint/40 px-4 py-3 text-sm text-body">Signed in as <span className="font-medium text-heading">{user.name}</span> · {user.role}</p>}

          {(!user || needsPhone) && (
            <form className="space-y-4" noValidate onSubmit={(event) => void handleSubmit(submit)(event)}>
              {!user && signup && (
                <Field
                  label="Full name"
                  autoComplete="name"
                  icon={UserRound}
                  error={errors.name?.message}
                  registration={register("name", { validate: (v) => validName(v) || "Enter your full name (2 to 100 characters)." })}
                />
              )}
              {!user && (
                <Field
                  label="Email"
                  type="email"
                  autoComplete="email"
                  icon={Mail}
                  error={errors.email?.message}
                  registration={register("email", {
                    required: "Enter your email.",
                    pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Enter a valid email." },
                  })}
                />
              )}
              {(needsPhone || signup) && phone()}
              {!user && (
                <>
                  <Field
                    label="Password"
                    type={visible ? "text" : "password"}
                    autoComplete={signup ? "new-password" : "current-password"}
                    icon={Lock}
                    error={errors.password?.message}
                    trailing={passwordToggle}
                    registration={register("password", {
                      required: "Enter your password.",
                      ...(signup && {
                        minLength: { value: MIN_PASSWORD_LENGTH, message: "Use at least 8 characters." },
                        maxLength: { value: MAX_PASSWORD_LENGTH, message: "Use at most 128 characters." },
                      }),
                    })}
                  />
                  {signup && (
                    <Field
                      label="Confirm password"
                      type={visible ? "text" : "password"}
                      autoComplete="new-password"
                      icon={Lock}
                      error={errors.confirmPassword?.message}
                      trailing={passwordToggle}
                      registration={register("confirmPassword", {
                        validate: (value) => value === getValues("password") || "Passwords must match.",
                      })}
                    />
                  )}
                </>
              )}
              <LoadingButton className="mt-2 h-11 w-full rounded-xl bg-primary text-primary-foreground shadow-sm shadow-primary/15 hover:bg-primary/90" type="submit" loading={isSubmitting} disabled={busy}>
                {needsPhone ? "Save phone number" : heading}
              </LoadingButton>
            </form>
          )}

          {(logoutError || message || (oauthError && !user)) && <ErrorMessage>{logoutError || message || "Google sign-in did not complete. Try again."}</ErrorMessage>}

          {!user && (
            <div className="flex items-center gap-3 text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
              <span className="h-px flex-1 bg-border" aria-hidden="true" />
              <span>Or</span>
              <span className="h-px flex-1 bg-border" aria-hidden="true" />
            </div>
          )}

          <LoadingButton
            className="h-11 w-full rounded-xl border-border bg-white text-foreground hover:bg-mint/40"
            type="button"
            variant="outline"
            loading={busy}
            disabled={isSubmitting}
            onClick={accountAction}
          >
            {!busy && !user && <GoogleIcon />}
            {user ? "Log out" : "Continue with Google"}
          </LoadingButton>

          {!user && (
            <p className="text-center text-sm text-muted-foreground">
              {signup ? "Already registered? " : "Don’t have an account? "}
              <Link
                className="font-semibold text-primary underline-offset-4 transition-colors hover:text-forest hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                href={signup ? "/login" : "/register"}
              >
                {signup ? "Log in" : "Create an account"}
              </Link>
            </p>
          )}
        </>
      )}
    </div>
  );

  const layout = user
    ? {
        imageSrc: signup ? "/images/register.webp" : "/images/login.webp",
        imageAlt: signup ? "Volunteers planting trees and supporting recycling" : "Modern recycling facility in green tones",
        imageTagline: needsPhone ? "One last step for a cleaner routine." : "Your ECOBIN account, ready when you are.",
        imageMessage: needsPhone
          ? "Add your phone number so pickup updates and account actions stay connected."
          : "Manage your requests and keep track of responsible collection in one place.",
        formSide: "right" as const,
      }
    : signup
      ? {
          imageSrc: "/images/register.webp",
          imageAlt: "Volunteers planting trees and supporting recycling",
          imageTagline: "Join the movement for cleaner communities.",
          imageMessage: "Create your account to request pickups, follow progress, and support responsible recycling.",
          formSide: "left" as const,
        }
      : {
          imageSrc: "/images/login.webp",
          imageAlt: "Modern recycling facility in green tones",
          imageTagline: "A cleaner routine starts here.",
          imageMessage: "Sign in to manage pickups, track requests, and keep your recycling efforts moving.",
          formSide: "right" as const,
        };

  return <AuthLayout {...layout}>{formContent}</AuthLayout>;
}





