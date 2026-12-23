"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { ErrorMessage } from "@/components/shared/feedback";
import { LoadingButton } from "@/components/shared/loading-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { apiFetch } from "@/lib/api-client";

export interface RecyclingCenterRecord {
  id: string;
  name: string;
  address: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface FormValues {
  name: string;
  address: string;
  isActive: boolean;
}

function defaults(center?: RecyclingCenterRecord | null): FormValues {
  return center ? {
    name: center.name,
    address: center.address,
    isActive: center.isActive,
  } : { name: "", address: "", isActive: true };
}

export function RecyclingCenterFormDialog({ open, center, onOpenChange, onSaved }: {
  open: boolean;
  center?: RecyclingCenterRecord | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const editing = !!center;
  const [serverError, setServerError] = useState("");
  const { control, register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<FormValues>({ defaultValues: defaults(center) });

  const submit = handleSubmit(async values => {
    setServerError("");
    const payload = {
      name: values.name.trim(),
      address: values.address.trim(),
      isActive: values.isActive,
    };
    try {
      const path = editing ? `/api/admin/recycling-centers/${center.id}` : "/api/admin/recycling-centers";
      const response = await apiFetch(path, {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
      const result = await response.json() as { error?: { message?: string } };
      if (!response.ok) throw new Error(result.error?.message || "Could not save the recycling center.");
      onSaved();
      reset(defaults());
      onOpenChange(false);
    } catch (error) {
      setServerError(error instanceof Error ? error.message : "Could not save the recycling center.");
    }
  });

  return <Dialog open={open} onOpenChange={value => { if (!isSubmitting) onOpenChange(value); }}>
    <DialogContent className="max-h-[92svh] overflow-y-auto rounded-2xl sm:max-w-xl">
      <DialogHeader>
        <DialogTitle className="font-heading text-xl text-heading">{editing ? "Edit recycling center" : "Add recycling center"}</DialogTitle>
        <DialogDescription>Operators can choose active centers when recording recycling work.</DialogDescription>
      </DialogHeader>
      <form className="space-y-5" noValidate onSubmit={submit}>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="center-name">Center name</Label>
            <Input id="center-name" maxLength={100} aria-invalid={!!errors.name}
              {...register("name", { required: "Enter a center name.", validate: value => value.trim().length >= 2 || "Use at least 2 characters." })} />
            {errors.name && <ErrorMessage>{errors.name.message}</ErrorMessage>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="center-address">Address</Label>
            <Input id="center-address" maxLength={200} aria-invalid={!!errors.address}
              {...register("address", { required: "Enter an address.", validate: value => value.trim().length >= 5 || "Use at least 5 characters." })} />
            {errors.address && <ErrorMessage>{errors.address.message}</ErrorMessage>}
          </div>
          <Controller control={control} name="isActive" render={({ field }) => <div className="flex items-center gap-3">
            <Switch id="center-active" checked={field.value} onCheckedChange={field.onChange} disabled={isSubmitting} />
            <Label htmlFor="center-active">Active and available to Operators</Label>
          </div>} />
        </div>
        {serverError && <ErrorMessage>{serverError}</ErrorMessage>}
        <DialogFooter>
          <Button type="button" variant="outline" className="rounded-xl" disabled={isSubmitting} onClick={() => onOpenChange(false)}>Cancel</Button>
          <LoadingButton type="submit" loading={isSubmitting} className="rounded-xl">{editing ? "Save changes" : "Create center"}</LoadingButton>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}

