"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { ErrorMessage } from "@/components/shared/feedback";
import { ImageUploader } from "@/components/shared/image-uploader";
import { LoadingButton } from "@/components/shared/loading-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/api-client";

export interface CategoryRecord {
  id: string;
  name: string;
  description: string;
  image: string;
  examples: string[];
  pricePerKg: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface FormValues {
  name: string;
  description: string;
  image: string;
  examplesText: string;
  pricePerKg: number;
  isActive: boolean;
}

function formDefaults(category?: CategoryRecord | null): FormValues {
  return category ? {
    name: category.name,
    description: category.description,
    image: category.image,
    examplesText: category.examples.join("\n"),
    pricePerKg: category.pricePerKg,
    isActive: category.isActive,
  } : { name: "", description: "", image: "", examplesText: "", pricePerKg: 0, isActive: true };
}

function cloudinaryImageUrl(value: string) {
  try {
    const url = new URL(value);
    return url.origin === "https://res.cloudinary.com" && !url.username && !url.password &&
      /^\/[^/]+\/image\/upload\/.+/.test(url.pathname) && !url.pathname.endsWith("/");
  } catch {
    return false;
  }
}

export function CategoryFormDialog({ open, category, onOpenChange, onSaved }: {
  open: boolean;
  category?: CategoryRecord | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const editing = !!category;
  const [serverError, setServerError] = useState("");
  const { control, register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<FormValues>({ defaultValues: formDefaults(category) });

  const submit = handleSubmit(async values => {
    setServerError("");
    const examples = values.examplesText.split(/\r?\n/).map(example => example.trim()).filter(Boolean);
    const payload = {
      name: values.name.trim(),
      description: values.description.trim(),
      image: values.image,
      examples,
      pricePerKg: values.pricePerKg,
      isActive: values.isActive,
    };
    try {
      const path = editing ? `/api/admin/categories/${category.id}` : "/api/admin/categories";
      const response = await apiFetch(path, { method: editing ? "PUT" : "POST", body: JSON.stringify(payload) });
      const result = await response.json() as { error?: { message?: string } };
      if (!response.ok) throw new Error(result.error?.message || "Could not save the category.");
      onSaved();
      reset(formDefaults());
      onOpenChange(false);
    } catch (error) {
      setServerError(error instanceof Error ? error.message : "Could not save the category.");
    }
  });

  return <Dialog open={open} onOpenChange={value => { if (!isSubmitting) onOpenChange(value); }}>
    <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>{editing ? "Edit category" : "Create category"}</DialogTitle>
        <DialogDescription>Set the price per kilogram and list the materials accepted in this category.</DialogDescription>
      </DialogHeader>
      <form className="space-y-5" onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="category-name">Name</Label>
            <Input id="category-name" maxLength={80} aria-invalid={!!errors.name}
              {...register("name", { required: "Enter a category name.", validate: value => value.trim().length >= 2 || "Use at least 2 characters." })} />
            {errors.name && <ErrorMessage>{errors.name.message}</ErrorMessage>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="category-price">Price per kg</Label>
            <Input id="category-price" type="number" min="0" step="any" inputMode="decimal" aria-invalid={!!errors.pricePerKg}
              {...register("pricePerKg", { valueAsNumber: true, validate: value => Number.isFinite(value) && value >= 0 || "Enter a nonnegative price." })} />
            {errors.pricePerKg && <ErrorMessage>{errors.pricePerKg.message}</ErrorMessage>}
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="category-description">Description</Label>
            <Textarea id="category-description" maxLength={1000} rows={4} aria-invalid={!!errors.description}
              {...register("description", { required: "Enter a description.", validate: value => value.trim().length > 0 || "Enter a description." })} />
            {errors.description && <ErrorMessage>{errors.description.message}</ErrorMessage>}
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="category-examples">Accepted examples <span className="font-normal text-muted-foreground">(one per line)</span></Label>
            <Textarea id="category-examples" rows={4} maxLength={1400} aria-invalid={!!errors.examplesText}
              {...register("examplesText", { validate: value => {
                const examples = value.split(/\r?\n/).map(example => example.trim()).filter(Boolean);
                return (examples.length >= 1 && examples.length <= 12 && examples.every(example => example.length <= 100)) || "Add 1 to 12 examples, each at most 100 characters.";
              } })} />
            {errors.examplesText && <ErrorMessage>{errors.examplesText.message}</ErrorMessage>}
          </div>
          <div className="sm:col-span-2">
            <Controller control={control} name="image" rules={{ validate: value => cloudinaryImageUrl(value) || "Upload a category image before saving." }}
              render={({ field }) => <ImageUploader purpose="category" value={field.value || null} onChange={value => field.onChange(value ?? "")} disabled={isSubmitting} />} />
            {errors.image && <ErrorMessage>{errors.image.message}</ErrorMessage>}
          </div>
          <Controller control={control} name="isActive" rules={{ validate: value => typeof value === "boolean" }} render={({ field }) => <div className="flex items-center gap-3 sm:col-span-2">
            <Switch id="category-active" checked={field.value} onCheckedChange={field.onChange} disabled={isSubmitting} />
            <Label htmlFor="category-active">Active and visible to customers</Label>
          </div>} />
        </div>
        {serverError && <ErrorMessage>{serverError}</ErrorMessage>}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={isSubmitting} onClick={() => onOpenChange(false)}>Cancel</Button>
          <LoadingButton type="submit" loading={isSubmitting}>{editing ? "Save changes" : "Create category"}</LoadingButton>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
