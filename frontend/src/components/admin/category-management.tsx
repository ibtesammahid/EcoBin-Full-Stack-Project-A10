"use client";

import { useListQuery, ListControls, ListPages } from "@/components/shared/list-controls";
import Image from "next/image";
import { useEffect, useState } from "react";
import { AlertTriangle, Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { EmptyState, ErrorMessage } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiFetch } from "@/lib/api-client";
import { CategoryFormDialog, type CategoryRecord } from "@/components/admin/category-form-dialog";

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
  const list = useListQuery("asc");
  const { page, query, status, params, setPage } = list;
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
  const queryKey = JSON.stringify([params, refresh]);
  const currentList = snapshot?.key === queryKey ? snapshot.value : null;
  const categories = currentList?.categories ?? [];
  const total = currentList?.total ?? 0;
  const totalPages = currentList?.totalPages ?? 0;
  const loading = !currentList && loadFailure?.key !== queryKey;
  const error = actionError || (loadFailure?.key === queryKey ? loadFailure.message : "");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await apiFetch(`/api/admin/categories?${params}`, { signal: controller.signal });
        const result = await jsonResult(response) as CategoryList;
        if (!Array.isArray(result.categories)) throw new Error("Invalid category response.");
        if (controller.signal.aborted) return;
        setSnapshot({ key: queryKey, value: result });
        setLoadFailure(null);
        if (page > Math.max(1, result.totalPages)) setPage(Math.max(1, result.totalPages));
      } catch (cause) {
        if (!controller.signal.aborted) setLoadFailure({ key: queryKey, message: cause instanceof Error ? cause.message : "Could not load categories." });
      }
    }
    void load();
    return () => controller.abort();
  }, [page, params, queryKey, setPage]);

  function createCategory() { setEditing(null); setFormOpen(true); }
  function editCategory(category: CategoryRecord) { setEditing(category); setFormOpen(true); }
  async function viewDetails(category: CategoryRecord) {
    setDetails(category); setDetailsLoading(true); setDetailsError("");
    try {
      const response = await apiFetch(`/api/admin/categories/${category.id}`);
      const result = await jsonResult(response) as { category: CategoryRecord };
      setDetails(current => current?.id === category.id ? result.category : current);
    } catch (cause) { setDetailsError(cause instanceof Error ? cause.message : "Could not load category details."); }
    finally { setDetailsLoading(false); }
  }
  async function toggleActive(category: CategoryRecord) {
    if (category.isActive && !window.confirm("Deactivate " + category.name + "?")) return;
    setBusyId(category.id); setActionError(""); setNotice("");
    try {
      const response = await apiFetch(`/api/admin/categories/${category.id}`, { method: "PATCH", body: JSON.stringify({ isActive: !category.isActive }) });
      const result = await jsonResult(response) as { category: CategoryRecord };
      setNotice(result.category.isActive ? `${category.name} activated.` : `${category.name} deactivated.`);
      setRefresh(value => value + 1);
    } catch (cause) { setActionError(cause instanceof Error ? cause.message : "Could not update category status."); }
    finally { setBusyId(""); }
  }
  async function confirmDelete() {
    if (!deleteCandidate) return;
    setDeleting(true); setActionError(""); setNotice("");
    try {
      const response = await apiFetch(`/api/admin/categories/${deleteCandidate.id}`, { method: "DELETE" });
      const result = await jsonResult(response) as { action?: string };
      setDeleteCandidate(null);
      setNotice(result.action === "deactivated" ? `${deleteCandidate.name} is used by existing requests, so it was deactivated. Historical request snapshots were preserved.` : `${deleteCandidate.name} was deleted.`);
      setRefresh(value => value + 1);
    } catch (cause) { setActionError(cause instanceof Error ? cause.message : "Could not delete category."); }
    finally { setDeleting(false); }
  }

  return <section className="space-y-5">
    <div className="flex flex-col gap-4 rounded-2xl border border-border/80 bg-card p-5 shadow-sm shadow-black/[0.02] sm:flex-row sm:items-end sm:justify-between sm:p-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">Admin workspace</p>
        <h1 className="mt-2 font-heading text-page font-bold tracking-tight text-heading">Waste categories</h1>
        <p className="mt-2 max-w-3xl text-sm leading-7 text-muted-foreground sm:text-base">Manage active materials, accepted examples, category images, and price per kilogram.</p>
      </div>
      <Button type="button" className="min-h-11 shrink-0 rounded-xl" onClick={createCategory}><Plus aria-hidden="true" />Add category</Button>
    </div>

    <ListControls list={list} label="Name, description or example" statuses={["active", "inactive"]} alphabetical />
    {error && <ErrorMessage onRetry={loadFailure?.key === queryKey ? () => setRefresh(n => n + 1) : undefined}>{error}</ErrorMessage>}
    {notice && <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800" role="status">{notice}</p>}

    <div className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm shadow-black/[0.02]">
      {loading ? <div className="space-y-3 p-5">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-muted/40" />)}</div> : categories.length ? <>
        <div className="overflow-x-auto">
          <Table className="min-w-[52rem]">
            <TableHeader><TableRow className="bg-muted/20 hover:bg-muted/20">
              <TableHead className="px-4">Category</TableHead><TableHead>Accepted examples</TableHead><TableHead>Price / kg</TableHead><TableHead>Status</TableHead><TableHead className="text-right"><span className="sr-only">Actions</span></TableHead>
            </TableRow></TableHeader>
            <TableBody>{categories.map(category => <TableRow key={category.id} className="hover:bg-muted/10">
              <TableCell className="px-4">
                <div className="flex min-w-56 items-center gap-3">
                  <Image unoptimized src={category.image} alt="" width={48} height={48} className="size-12 shrink-0 rounded-xl border border-border/70 object-cover bg-muted/20" />
                  <span className="min-w-0"><span className="block truncate font-semibold text-heading">{category.name}</span><span className="block max-w-72 truncate text-xs text-muted-foreground">{category.description}</span></span>
                </div>
              </TableCell>
              <TableCell className="max-w-56 truncate text-muted-foreground">{category.examples.slice(0, 3).join(", ")}{category.examples.length > 3 ? ` +${category.examples.length - 3}` : ""}</TableCell>
              <TableCell className="font-medium text-heading">{formatPrice(category.pricePerKg)}</TableCell>
              <TableCell><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${category.isActive ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-zinc-100 text-zinc-700 ring-zinc-200"}`}>{category.isActive ? "Active" : "Inactive"}</span></TableCell>
              <TableCell><div className="flex items-center justify-end gap-1">
                <Button type="button" variant="ghost" size="icon-sm" aria-label={`View ${category.name}`} onClick={() => void viewDetails(category)}><Eye aria-hidden="true" /></Button>
                <Button type="button" variant="ghost" size="icon-sm" aria-label={`Edit ${category.name}`} onClick={() => editCategory(category)}><Pencil aria-hidden="true" /></Button>
                <Button type="button" variant="ghost" size="sm" className="rounded-lg" disabled={busyId === category.id} onClick={() => void toggleActive(category)}>{busyId === category.id ? "Saving..." : category.isActive ? "Deactivate" : "Activate"}</Button>
                <Button type="button" variant="ghost" size="icon-sm" aria-label={`Delete ${category.name}`} onClick={() => setDeleteCandidate(category)}><Trash2 aria-hidden="true" className="text-destructive" /></Button>
              </div></TableCell>
            </TableRow>)}</TableBody>
          </Table>
        </div>
        <div className="flex flex-col gap-3 border-t border-border/70 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">{total} {total === 1 ? "category" : "categories"}</p>
          <ListPages page={page} totalPages={totalPages} />
        </div>
      </> : loadFailure?.key === queryKey ? null : <div className="p-5"><EmptyState title="No categories found" description={query || status ? "Try a different search or status filter." : "Create a category to make it available to customers."} action={<Button type="button" className="rounded-xl" onClick={createCategory}>Add category</Button>} /></div>}
    </div>

    {formOpen && <CategoryFormDialog key={editing?.id ?? "new-category"} open category={editing} onOpenChange={setFormOpen} onSaved={() => setRefresh(value => value + 1)} />}
    <Dialog open={!!details} onOpenChange={open => { if (!open) { setDetails(null); setDetailsError(""); } }}>
      <DialogContent className="max-h-[90svh] overflow-y-auto rounded-2xl sm:max-w-xl">
        {details && <>
          <DialogHeader><DialogTitle className="font-heading text-xl text-heading">{details.name}</DialogTitle><DialogDescription>Category details</DialogDescription></DialogHeader>
          {detailsLoading && <p role="status" className="text-sm text-muted-foreground">Refreshing details...</p>}
          {detailsError && <ErrorMessage>{detailsError}</ErrorMessage>}
          <Image unoptimized src={details.image} alt={`${details.name} category`} width={640} height={360} className="max-h-64 w-full rounded-xl border border-border/70 bg-muted/10 object-contain" />
          <dl className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2"><dt className="text-sm font-semibold text-heading">Description</dt><dd className="text-sm leading-7 text-muted-foreground">{details.description}</dd></div>
            <div className="space-y-1"><dt className="text-sm font-semibold text-heading">Price per kg</dt><dd className="text-sm text-muted-foreground">{formatPrice(details.pricePerKg)}</dd></div>
            <div className="space-y-1"><dt className="text-sm font-semibold text-heading">Status</dt><dd className="text-sm text-muted-foreground">{details.isActive ? "Active" : "Inactive"}</dd></div>
            <div className="space-y-1 sm:col-span-2"><dt className="text-sm font-semibold text-heading">Accepted examples</dt><dd className="text-sm leading-7 text-muted-foreground">{details.examples.join(", ")}</dd></div>
          </dl>
        </>}
      </DialogContent>
    </Dialog>
    <AlertDialog open={!!deleteCandidate} onOpenChange={open => { if (!open && !deleting) setDeleteCandidate(null); }}>
      <AlertDialogContent className="rounded-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2"><AlertTriangle aria-hidden="true" className="size-5 text-destructive" />Delete category?</AlertDialogTitle>
          <AlertDialogDescription>Unused categories are permanently deleted. Categories used in collection requests are deactivated to preserve request history.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting} className="rounded-xl">Cancel</AlertDialogCancel>
          <AlertDialogAction disabled={deleting} className="rounded-xl bg-destructive text-white hover:bg-destructive/90" onClick={event => { event.preventDefault(); void confirmDelete(); }}>{deleting ? "Checking..." : "Delete category"}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </section>;
}
