"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { ErrorMessage } from "@/components/shared/feedback";
import { LoadingButton } from "@/components/shared/loading-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, validName, validPhone } from "@/lib/account-rules";

interface Fields {
  name: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
}

export function CreateOperatorForm() {
  const [message, setMessage] = useState("");
  const [created, setCreated] = useState("");
  const { register, handleSubmit, getValues, reset, formState: { errors, isSubmitting } } = useForm<Fields>();

  const submit = handleSubmit(async fields => {
    setMessage("");
    setCreated("");
    try {
      const response = await fetch("/api/admin/operators", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(fields),
      });
      const result = await response.json() as { user?: { email?: string }; error?: { message?: string } };
      if (!response.ok || !result.user?.email) {
        setMessage(result.error?.message || "Could not create the operator account.");
        return;
      }
      setCreated(`Operator account created for ${result.user.email}.`);
      reset();
    } catch {
      setMessage("Could not reach the account service. Please try again.");
    }
  });

  return <form className="space-y-5" noValidate onSubmit={submit}>
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2">
        <Label htmlFor="operator-name">Full name</Label>
        <Input id="operator-name" autoComplete="name" aria-invalid={!!errors.name}
          aria-describedby={errors.name ? "operator-name-error" : undefined}
          {...register("name", { validate: value => validName(value) || "Enter a full name of 2 to 100 characters." })} />
        {errors.name && <ErrorMessage id="operator-name-error">{errors.name.message}</ErrorMessage>}
      </div>
      <div className="space-y-2">
        <Label htmlFor="operator-email">Email</Label>
        <Input id="operator-email" type="email" autoComplete="email" aria-invalid={!!errors.email}
          aria-describedby={errors.email ? "operator-email-error" : undefined}
          {...register("email", { required: "Enter an email address.", pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Enter a valid email address." } })} />
        {errors.email && <ErrorMessage id="operator-email-error">{errors.email.message}</ErrorMessage>}
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="operator-phone">Phone number</Label>
        <Input id="operator-phone" type="tel" autoComplete="tel" aria-invalid={!!errors.phone}
          aria-describedby={errors.phone ? "operator-phone-error" : undefined}
          {...register("phone", { validate: value => validPhone(value) || "Enter a phone number with 7 to 15 digits." })} />
        {errors.phone && <ErrorMessage id="operator-phone-error">{errors.phone.message}</ErrorMessage>}
      </div>
      <div className="space-y-2">
        <Label htmlFor="operator-password">Temporary password</Label>
        <Input id="operator-password" type="password" autoComplete="new-password" aria-invalid={!!errors.password}
          aria-describedby={errors.password ? "operator-password-error" : undefined}
          {...register("password", { required: "Enter a temporary password.", minLength: { value: MIN_PASSWORD_LENGTH, message: `Use at least ${MIN_PASSWORD_LENGTH} characters.` }, maxLength: { value: MAX_PASSWORD_LENGTH, message: `Use at most ${MAX_PASSWORD_LENGTH} characters.` } })} />
        {errors.password && <ErrorMessage id="operator-password-error">{errors.password.message}</ErrorMessage>}
      </div>
      <div className="space-y-2">
        <Label htmlFor="operator-confirm-password">Confirm password</Label>
        <Input id="operator-confirm-password" type="password" autoComplete="new-password" aria-invalid={!!errors.confirmPassword}
          aria-describedby={errors.confirmPassword ? "operator-confirm-password-error" : undefined}
          {...register("confirmPassword", { required: "Confirm the temporary password.", validate: value => value === getValues("password") || "Passwords must match." })} />
        {errors.confirmPassword && <ErrorMessage id="operator-confirm-password-error">{errors.confirmPassword.message}</ErrorMessage>}
      </div>
    </div>
    {message && <ErrorMessage>{message}</ErrorMessage>}
    {created && <p className="text-sm font-medium text-primary" role="status">{created}</p>}
    <LoadingButton type="submit" loading={isSubmitting} className="h-11">Create operator</LoadingButton>
    <p className="text-xs text-muted-foreground">The account is created as an active OPERATOR. Public registration cannot assign roles.</p>
  </form>;
}
