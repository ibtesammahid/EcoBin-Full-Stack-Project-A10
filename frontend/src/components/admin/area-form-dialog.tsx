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
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/api-client";

export interface AreaRecord {
  id: string;
  name: string;
  city: string;
  description: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface FormValues {
  name: string;
  city: string;
  description: string;
  isActive: boolean;
}

function defaults(area?: AreaRecord | null): FormValues {
  return area ? {
    name: area.name,
    city: area.city,
    description: area.description,
    isActive: area.isActive,
  } : { name: "", city: "", description: "", isActive: true };
}

export function AreaFormDialog({ open, area, onOpenChange, onSaved }: {
  open: boolean;
  area?: AreaRecord | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const editing = !!area;
  const [serverError, setServerError] = useState("");
  const { control, register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<FormValues>({ defaultValues: defaults(area) });

  const submit = handleSubmit(async values => {
    setServerError("");
    const payload = {
      name: values.name.trim(),
      city: values.city.trim(),
      description: values.description.trim(),
      isActive: values.isActive,
    };
    try {
      const path = editing ? `/api/admin/areas/${area.id}` : "/api/admin/areas";
      const response = await apiFetch(path, { method: editing ? "PUT" : "POST", body: JSON.stringify(payload) });
      const result = await response.json() as { error?: { message?: string } };
      if (!response.ok) throw new Error(result.error?.message || "Could not save the area.");
      onSaved();
      reset(defaults());
      onOpenChange(false);
    } catch (error) {
      setServerError(error instanceof Error ? error.message : "Could not save the area.");
    }
  });

  return <Dialog open={open} onOpenChange={value => { if (!isSubmitting) onOpenChange(value); }}>
    <DialogContent className="max-h-[92svh] overflow-y-auto rounded-2xl sm:max-w-xl">
      <DialogHeader>
        <DialogTitle className="font-heading text-xl text-heading">{editing ? "Edit service area" : "Add service area"}</DialogTitle>
        <DialogDescription>Customers can choose active service areas when arranging a pickup.</DialogDescription>
      </DialogHeader>
      <form className="space-y-5" noValidate onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="area-name">Area name</Label>
            <Input id="area-name" maxLength={80} aria-invalid={!!errors.name}
              {...register("name", { required: "Enter an area name.", validate: value => value.trim().length >= 2 || "Use at least 2 characters." })} />
            {errors.name && <ErrorMessage>{errors.name.message}</ErrorMessage>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="area-city">City or district</Label>
            <Input id="area-city" maxLength={100} aria-invalid={!!errors.city}
              {...register("city", { required: "Enter a city or district.", validate: value => value.trim().length >= 2 || "Use at least 2 characters." })} />
            {errors.city && <ErrorMessage>{errors.city.message}</ErrorMessage>}
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="area-description">Short description</Label>
            <Textarea id="area-description" maxLength={300} rows={3} aria-invalid={!!errors.description}
              {...register("description", { required: "Enter a short description.", validate: value => value.trim().length >= 2 || "Use at least 2 characters." })} />
            {errors.description && <ErrorMessage>{errors.description.message}</ErrorMessage>}
          </div>
          <Controller control={control} name="isActive" render={({ field }) => <div className="flex items-center gap-3 sm:col-span-2">
            <Switch id="area-active" checked={field.value} onCheckedChange={field.onChange} disabled={isSubmitting} />
            <Label htmlFor="area-active">Active and available for pickup choices</Label>
          </div>} />
        </div>
        {serverError && <ErrorMessage>{serverError}</ErrorMessage>}
        <DialogFooter>
          <Button type="button" variant="outline" className="rounded-xl" disabled={isSubmitting} onClick={() => onOpenChange(false)}>Cancel</Button>
          <LoadingButton type="submit" loading={isSubmitting} className="rounded-xl">{editing ? "Save changes" : "Create area"}</LoadingButton>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}

