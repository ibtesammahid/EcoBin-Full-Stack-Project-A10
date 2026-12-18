"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Eye, MapPin, Pencil, Plus, Search, Trash2 } from "lucide-react";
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
import { AreaFormDialog, type AreaRecord } from "@/components/admin/area-form-dialog";

const pageSize = 10;
type AreaList = { areas: AreaRecord[]; page: number; total: number; totalPages: number };

async function jsonResult(response: Response) {
  const value = await response.json() as { error?: { message?: string }; [key: string]: unknown };
  if (!response.ok) throw new Error(value.error?.message || "The area request failed.");
  return value;
}

export function AreaManagement() {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const [snapshot, setSnapshot] = useState<{ key: string; value: AreaList } | null>(null);
  const [loadError, setLoadError] = useState<{ key: string; message: string } | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [busyId, setBusyId] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AreaRecord | null>(null);
  const [details, setDetails] = useState<AreaRecord | null>(null);
  const [detailsError, setDetailsError] = useState("");
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [deleteCandidate, setDeleteCandidate] = useState<AreaRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const queryKey = JSON.stringify([page, pageSize, query, status, refresh]);
  const currentList = snapshot?.key === queryKey ? snapshot.value : null;
  const areas = currentList?.areas ?? [];
  const total = currentList?.total ?? 0;
  const totalPages = currentList?.totalPages ?? 0;
  const loading = !currentList && loadError?.key !== queryKey;
  const error = actionError || (loadError?.key === queryKey ? loadError.message : "");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize), status });
      if (query) params.set("q", query);
      try {
        const response = await apiFetch(`/api/admin/areas?${params}`, { signal: controller.signal });
        const result = await jsonResult(response) as AreaList;
        if (!Array.isArray(result.areas)) throw new Error("Invalid area response.");
        if (controller.signal.aborted) return;
        setSnapshot({ key: queryKey, value: result });
        setLoadError(null);
        if (result.totalPages > 0 && page > result.totalPages) setPage(result.totalPages);
      } catch (cause) {
        if (!controller.signal.aborted) setLoadError({ key: queryKey, message: cause instanceof Error ? cause.message : "Could not load service areas." });
      }
    }
    void load();
    return () => controller.abort();
  }, [page, query, queryKey, refresh, status]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setQuery(searchInput.trim());
  }

  function createArea() {
    setEditing(null);
    setFormOpen(true);
  }

  function editArea(area: AreaRecord) {
    setEditing(area);
    setFormOpen(true);
  }

  async function viewDetails(area: AreaRecord) {
    setDetails(area);
    setDetailsError("");
    setDetailsLoading(true);
    try {
      const response = await apiFetch(`/api/admin/areas/${area.id}`);
      const result = await jsonResult(response) as { area: AreaRecord };
      setDetails(current => current?.id === area.id ? result.area : current);
    } catch (cause) {
      setDetailsError(cause instanceof Error ? cause.message : "Could not load area details.");
    } finally {
      setDetailsLoading(false);
    }
  }

  async function toggleActive(area: AreaRecord) {
    setBusyId(area.id);
    setActionError("");
    setNotice("");
    try {
      const response = await apiFetch(`/api/admin/areas/${area.id}`, { method: "PATCH", body: JSON.stringify({ isActive: !area.isActive }) });
      const result = await jsonResult(response) as { area: AreaRecord };
      setNotice(result.area.isActive ? `${area.name} is active for pickup choices.` : `${area.name} is deactivated and removed from pickup choices.`);
      setRefresh(value => value + 1);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not change area status.");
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
      const response = await apiFetch(`/api/admin/areas/${deleteCandidate.id}`, { method: "DELETE" });
      await jsonResult(response);
      setDeleteCandidate(null);
      setNotice(`${deleteCandidate.name} was deleted.`);
      setRefresh(value => value + 1);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not delete the area.");
      setDeleteCandidate(null);
    } finally {
      setDeleting(false);
    }
  }

  return <section className="mx-auto w-full max-w-7xl space-y-6">
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-2">
        <p className="text-sm font-semibold uppercase tracking-wide text-primary">Admin workspace</p>
        <h1 className="text-page font-bold tracking-tight text-heading">Service areas</h1>
        <p className="max-w-3xl leading-7">Manage the cities and districts available in customer pickup choices.</p>
      </div>
      <Button type="button" className="min-h-11 shrink-0" onClick={createArea}><Plus aria-hidden="true" />Add area</Button>
    </header>

    <form onSubmit={search} className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-[minmax(12rem,1fr)_12rem_auto] sm:items-end">
      <div className="space-y-2">
        <Label htmlFor="area-search">Search areas</Label>
        <Input id="area-search" value={searchInput} maxLength={100} onChange={event => setSearchInput(event.target.value)} placeholder="Name, city or description" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="area-status">Status</Label>
        <select id="area-status" value={status} onChange={event => { setStatus(event.target.value as typeof status); setPage(1); }}
          className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <option value="all">All areas</option><option value="active">Active only</option><option value="inactive">Inactive only</option>
        </select>
      </div>
      <Button type="submit" variant="outline" className="h-10"><Search aria-hidden="true" />Search</Button>
    </form>

    {error && <ErrorMessage>{error}</ErrorMessage>}
    {notice && <p className="text-sm font-medium text-primary" role="status">{notice}</p>}

    <div className="rounded-2xl border bg-card p-2 sm:p-4">
      {loading ? <p className="p-8 text-center text-sm text-muted-foreground" role="status">Loading areas…</p> : areas.length ? <>
        <Table>
          <TableHeader><TableRow><TableHead>Area</TableHead><TableHead>Description</TableHead><TableHead>Status</TableHead><TableHead><span className="sr-only">Actions</span></TableHead></TableRow></TableHeader>
          <TableBody>{areas.map(area => <TableRow key={area.id}>
            <TableCell><div className="flex min-w-48 items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-primary"><MapPin aria-hidden="true" className="size-5" /></span><span className="min-w-0"><span className="block truncate font-semibold text-heading">{area.name}</span><span className="block truncate text-xs text-muted-foreground">{area.city}</span></span></div></TableCell>
            <TableCell className="max-w-80 truncate">{area.description}</TableCell>
            <TableCell><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${area.isActive ? "bg-emerald-100 text-emerald-800" : "bg-muted text-muted-foreground"}`}>{area.isActive ? "Active" : "Inactive"}</span></TableCell>
            <TableCell><div className="flex items-center justify-end gap-1">
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`View ${area.name}`} onClick={() => void viewDetails(area)}><Eye aria-hidden="true" /></Button>
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`Edit ${area.name}`} onClick={() => editArea(area)}><Pencil aria-hidden="true" /></Button>
              <Button type="button" variant="ghost" size="sm" disabled={busyId === area.id} onClick={() => void toggleActive(area)}>{busyId === area.id ? "Saving…" : area.isActive ? "Deactivate" : "Activate"}</Button>
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`Delete ${area.name}`} onClick={() => setDeleteCandidate(area)}><Trash2 aria-hidden="true" className="text-destructive" /></Button>
            </div></TableCell>
          </TableRow>)}</TableBody>
        </Table>
        <div className="flex flex-col gap-3 px-2 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">{total} {total === 1 ? "area" : "areas"} · Page {page} of {Math.max(1, totalPages)}</p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(current => current - 1)}>Previous</Button>
            <Button type="button" variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(current => current + 1)}>Next</Button>
          </div>
        </div>
      </> : <EmptyState title="No service areas found" description={query || status !== "all" ? "Try a different search or status filter." : "Add an area to make it available for customer pickup choices."} action={<Button type="button" onClick={createArea}>Add area</Button>} />}
    </div>

    {formOpen && <AreaFormDialog key={editing?.id ?? "new-area"} open area={editing} onOpenChange={setFormOpen} onSaved={() => setRefresh(value => value + 1)} />}

    <Dialog open={!!details} onOpenChange={open => { if (!open) { setDetails(null); setDetailsError(""); } }}>
      <DialogContent className="sm:max-w-lg">
        {details && <>
          <DialogHeader><DialogTitle>{details.name}</DialogTitle><DialogDescription>{details.city} service area</DialogDescription></DialogHeader>
          {detailsLoading && <p role="status" className="text-sm text-muted-foreground">Refreshing details…</p>}
          {detailsError && <ErrorMessage>{detailsError}</ErrorMessage>}
          <p className="leading-7">{details.description}</p>
          <p className="text-sm text-muted-foreground">Status: {details.isActive ? "Active" : "Inactive"}</p>
        </>}
      </DialogContent>
    </Dialog>

    <AlertDialog open={!!deleteCandidate} onOpenChange={open => { if (!open && !deleting) setDeleteCandidate(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete service area?</AlertDialogTitle>
          <AlertDialogDescription>Only unused areas can be deleted. If a pickup references this area, deletion is rejected. Deactivate the area to remove it from new pickup choices while preserving existing pickup addresses.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
          <AlertDialogAction disabled={deleting} className="bg-destructive text-white hover:bg-destructive/90" onClick={event => { event.preventDefault(); void confirmDelete(); }}>{deleting ? "Checking…" : "Delete area"}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </section>;
}
