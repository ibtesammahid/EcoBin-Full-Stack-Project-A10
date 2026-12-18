"use client";

import Image from "next/image";
import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, Eye, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { EmptyState, ErrorMessage } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiFetch } from "@/lib/api-client";
import { CategoryFormDialog, type CategoryRecord } from "@/components/admin/category-form-dialog";

const pageSize = 10;

type CategoryList = { categories: CategoryRecord[]; page: number; total: number; totalPages: number };

async function jsonResult(response: Response) {
  const value = await response.json() as { error?: { message?: string }; [key: string]: unknown };
  if (!response.ok) throw new Error(value.error?.message || "The category request failed.");
  return value;
}

function formatPrice(value: number) {
  return new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}

export function CategoryManagement() {
  const [page, setPage] = useState(1);
  const [queryInput, setQueryInput] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const [snapshot, setSnapshot] = useState<{ key: string; value: CategoryList } | null>(null);
  const [loadFailure, setLoadFailure] = useState<{ key: string; message: string } | null>(null);
  const [busyId, setBusyId] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryRecord | null>(null);
  const [details, setDetails] = useState<CategoryRecord | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [deleteCandidate, setDeleteCandidate] = useState<CategoryRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const queryKey = JSON.stringify([page, pageSize, query, status, refresh]);
  const currentList = snapshot?.key === queryKey ? snapshot.value : null;
  const categories = currentList?.categories ?? [];
  const total = currentList?.total ?? 0;
  const totalPages = currentList?.totalPages ?? 0;
  const loading = !currentList && loadFailure?.key !== queryKey;
  const error = actionError || (loadFailure?.key === queryKey ? loadFailure.message : "");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize), status });
      if (query) params.set("q", query);
      try {
        const response = await apiFetch(`/api/admin/categories?${params}`, { signal: controller.signal });
        const result = await jsonResult(response) as CategoryList;
        if (!Array.isArray(result.categories)) throw new Error("Invalid category response.");
        if (controller.signal.aborted) return;
        setSnapshot({ key: queryKey, value: result });
        setLoadFailure(null);
        if (result.totalPages > 0 && page > result.totalPages) setPage(result.totalPages);
      } catch (cause) {
        if (!controller.signal.aborted) setLoadFailure({ key: queryKey, message: cause instanceof Error ? cause.message : "Could not load categories." });
      }
    }
    void load();
    return () => controller.abort();
  }, [page, query, queryKey, refresh, status]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setQuery(queryInput.trim());
  }

  function createCategory() {
    setEditing(null);
    setFormOpen(true);
  }

  function editCategory(category: CategoryRecord) {
    setEditing(category);
    setFormOpen(true);
  }

  async function viewDetails(category: CategoryRecord) {
    setDetails(category);
    setDetailsLoading(true);
    setDetailsError("");
    try {
      const response = await apiFetch(`/api/admin/categories/${category.id}`);
      const result = await jsonResult(response) as { category: CategoryRecord };
      setDetails(current => current?.id === category.id ? result.category : current);
    } catch (cause) {
      setDetailsError(cause instanceof Error ? cause.message : "Could not load category details.");
    } finally {
      setDetailsLoading(false);
    }
  }

  async function toggleActive(category: CategoryRecord) {
    setBusyId(category.id);
    setActionError("");
    setNotice("");
    try {
      const response = await apiFetch(`/api/admin/categories/${category.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !category.isActive }),
      });
      const result = await jsonResult(response) as { category: CategoryRecord };
      setNotice(result.category.isActive ? `${category.name} activated.` : `${category.name} deactivated.`);
      setRefresh(value => value + 1);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not update category status.");
    } finally {
      setBusyId("");
    }
  }

  async function confirmDelete() {
    if (!deleteCandidate) return;
    setDeleting(true);
    setActionError("");
    setNotice("");
    try {
      const response = await apiFetch(`/api/admin/categories/${deleteCandidate.id}`, { method: "DELETE" });
      const result = await jsonResult(response) as { action?: string };
      setDeleteCandidate(null);
      setNotice(result.action === "deactivated"
        ? `${deleteCandidate.name} is used by existing requests, so it was deactivated. Historical request snapshots were preserved.`
        : `${deleteCandidate.name} was deleted.`);
      setRefresh(value => value + 1);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not delete category.");
    } finally {
      setDeleting(false);
    }
  }

  return <section className="mx-auto w-full max-w-7xl space-y-6">
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-2">
        <h1 className="text-page font-bold tracking-tight text-heading">Waste categories</h1>
        <p className="max-w-3xl leading-7">Manage active materials, accepted examples, category images and price per kilogram.</p>
      </div>
      <Button type="button" className="min-h-11 shrink-0" onClick={createCategory}><Plus aria-hidden="true" />Add category</Button>
    </header>

    <form onSubmit={search} className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-[minmax(12rem,1fr)_12rem_auto] sm:items-end">
      <div className="space-y-2">
        <Label htmlFor="category-search">Search categories</Label>
        <Input id="category-search" value={queryInput} maxLength={100} onChange={event => setQueryInput(event.target.value)} placeholder="Name, description or example" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="category-status">Status</Label>
        <select id="category-status" value={status} onChange={event => { setStatus(event.target.value as typeof status); setPage(1); }}
          className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <option value="all">All categories</option><option value="active">Active only</option><option value="inactive">Inactive only</option>
        </select>
      </div>
      <Button type="submit" variant="outline" className="h-10"><Search aria-hidden="true" />Search</Button>
    </form>

    {error && <ErrorMessage>{error}</ErrorMessage>}
    {notice && <p className="text-sm font-medium text-primary" role="status">{notice}</p>}

    <div className="rounded-2xl border bg-card p-2 sm:p-4">
      {loading ? <p className="p-8 text-center text-sm text-muted-foreground" role="status">Loading categories…</p> : categories.length ? <>
        <Table>
          <TableHeader><TableRow>
            <TableHead>Category</TableHead><TableHead>Accepted examples</TableHead><TableHead>Price / kg</TableHead><TableHead>Status</TableHead><TableHead><span className="sr-only">Actions</span></TableHead>
          </TableRow></TableHeader>
          <TableBody>{categories.map(category => <TableRow key={category.id}>
            <TableCell>
              <div className="flex min-w-48 items-center gap-3">
                <Image unoptimized src={category.image} alt="" width={48} height={48} className="size-12 shrink-0 rounded-lg border object-cover" />
                <span className="min-w-0"><span className="block truncate font-semibold text-heading">{category.name}</span><span className="block max-w-72 truncate text-xs text-muted-foreground">{category.description}</span></span>
              </div>
            </TableCell>
            <TableCell className="max-w-56 truncate">{category.examples.slice(0, 3).join(", ")}{category.examples.length > 3 ? ` +${category.examples.length - 3}` : ""}</TableCell>
            <TableCell>{formatPrice(category.pricePerKg)}</TableCell>
            <TableCell><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${category.isActive ? "bg-emerald-100 text-emerald-800" : "bg-muted text-muted-foreground"}`}>{category.isActive ? "Active" : "Inactive"}</span></TableCell>
            <TableCell><div className="flex items-center justify-end gap-1">
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`View ${category.name}`} onClick={() => void viewDetails(category)}><Eye aria-hidden="true" /></Button>
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`Edit ${category.name}`} onClick={() => editCategory(category)}><Pencil aria-hidden="true" /></Button>
              <Button type="button" variant="ghost" size="sm" disabled={busyId === category.id} onClick={() => void toggleActive(category)}>{busyId === category.id ? "Saving…" : category.isActive ? "Deactivate" : "Activate"}</Button>
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`Delete ${category.name}`} onClick={() => setDeleteCandidate(category)}><Trash2 aria-hidden="true" className="text-destructive" /></Button>
            </div></TableCell>
          </TableRow>)}</TableBody>
        </Table>
        <div className="flex flex-col gap-3 px-2 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">{total} {total === 1 ? "category" : "categories"} · Page {page} of {Math.max(1, totalPages)}</p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(current => current - 1)}>Previous</Button>
            <Button type="button" variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(current => current + 1)}>Next</Button>
          </div>
        </div>
      </> : <EmptyState title="No categories found" description={query || status !== "all" ? "Try a different search or status filter." : "Create a category to make it available to customers."} action={<Button type="button" onClick={createCategory}>Add category</Button>} />}
    </div>

    {formOpen && <CategoryFormDialog key={editing?.id ?? "new-category"} open category={editing} onOpenChange={setFormOpen} onSaved={() => setRefresh(value => value + 1)} />}

    <Dialog open={!!details} onOpenChange={open => { if (!open) { setDetails(null); setDetailsError(""); } }}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        {details && <>
          <DialogHeader><DialogTitle>{details.name}</DialogTitle><DialogDescription>Category details</DialogDescription></DialogHeader>
          {detailsLoading && <p role="status" className="text-sm text-muted-foreground">Refreshing details…</p>}
          {detailsError && <ErrorMessage>{detailsError}</ErrorMessage>}
          <Image unoptimized src={details.image} alt={`${details.name} category`} width={640} height={360} className="max-h-64 w-full rounded-xl border object-contain" />
          <dl className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2"><dt className="text-sm font-semibold text-heading">Description</dt><dd className="text-sm leading-6">{details.description}</dd></div>
            <div className="space-y-1"><dt className="text-sm font-semibold text-heading">Price per kg</dt><dd>{formatPrice(details.pricePerKg)}</dd></div>
            <div className="space-y-1"><dt className="text-sm font-semibold text-heading">Status</dt><dd>{details.isActive ? "Active" : "Inactive"}</dd></div>
            <div className="space-y-1 sm:col-span-2"><dt className="text-sm font-semibold text-heading">Accepted examples</dt><dd>{details.examples.join(", ")}</dd></div>
          </dl>
        </>}
      </DialogContent>
    </Dialog>

    <AlertDialog open={!!deleteCandidate} onOpenChange={open => { if (!open && !deleting) setDeleteCandidate(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2"><AlertTriangle aria-hidden="true" className="size-5 text-destructive" />Delete category?</AlertDialogTitle>
          <AlertDialogDescription>Unused categories are permanently deleted. Categories used in collection requests are deactivated to preserve request history.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
          <AlertDialogAction disabled={deleting} className="bg-destructive text-white hover:bg-destructive/90" onClick={event => { event.preventDefault(); void confirmDelete(); }}>{deleting ? "Checking…" : "Delete category"}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </section>;
}
