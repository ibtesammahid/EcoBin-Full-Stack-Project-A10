"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Building2, Eye, Pencil, Plus, Search } from "lucide-react";
import { EmptyState, ErrorMessage } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiFetch } from "@/lib/api-client";
import { RecyclingCenterFormDialog, type RecyclingCenterRecord } from "@/components/admin/recycling-center-form-dialog";

const pageSize = 10;
type CenterList = {
  recyclingCenters: RecyclingCenterRecord[];
  page: number;
  total: number;
  totalPages: number;
};

async function jsonResult(response: Response) {
  const value = await response.json() as { error?: { message?: string }; [key: string]: unknown };
  if (!response.ok) throw new Error(value.error?.message || "The recycling center request failed.");
  return value;
}

export function RecyclingCenterManagement() {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const [snapshot, setSnapshot] = useState<{ key: string; value: CenterList } | null>(null);
  const [loadError, setLoadError] = useState<{ key: string; message: string } | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [busyId, setBusyId] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<RecyclingCenterRecord | null>(null);
  const [details, setDetails] = useState<RecyclingCenterRecord | null>(null);
  const [detailsError, setDetailsError] = useState("");
  const [detailsLoading, setDetailsLoading] = useState(false);

  const queryKey = JSON.stringify([page, pageSize, query, status, refresh]);
  const currentList = snapshot?.key === queryKey ? snapshot.value : null;
  const centers = currentList?.recyclingCenters ?? [];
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
        const response = await apiFetch(`/api/admin/recycling-centers?${params}`, { signal: controller.signal });
        const result = await jsonResult(response) as CenterList;
        if (!Array.isArray(result.recyclingCenters)) throw new Error("Invalid recycling center response.");
        if (controller.signal.aborted) return;
        setSnapshot({ key: queryKey, value: result });
        setLoadError(null);
        if (result.totalPages > 0 && page > result.totalPages) setPage(result.totalPages);
      } catch (cause) {
        if (!controller.signal.aborted) {
          setLoadError({
            key: queryKey,
            message: cause instanceof Error ? cause.message : "Could not load recycling centers.",
          });
        }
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

  function createCenter() {
    setEditing(null);
    setFormOpen(true);
  }

  function editCenter(center: RecyclingCenterRecord) {
    setEditing(center);
    setFormOpen(true);
  }

  async function viewDetails(center: RecyclingCenterRecord) {
    setDetails(center);
    setDetailsError("");
    setDetailsLoading(true);
    try {
      const response = await apiFetch(`/api/admin/recycling-centers/${center.id}`);
      const result = await jsonResult(response) as { recyclingCenter: RecyclingCenterRecord };
      setDetails(current => current?.id === center.id ? result.recyclingCenter : current);
    } catch (cause) {
      setDetailsError(cause instanceof Error ? cause.message : "Could not load recycling center details.");
    } finally {
      setDetailsLoading(false);
    }
  }

  async function toggleActive(center: RecyclingCenterRecord) {
    if (center.isActive && !window.confirm("Deactivate " + center.name + "?")) return;
    setBusyId(center.id);
    setActionError("");
    setNotice("");
    try {
      const response = await apiFetch(`/api/admin/recycling-centers/${center.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !center.isActive }),
      });
      const result = await jsonResult(response) as { recyclingCenter: RecyclingCenterRecord };
      setNotice(result.recyclingCenter.isActive
        ? `${center.name} is active for Operator choices.`
        : `${center.name} is deactivated and removed from new choices.`);
      setRefresh(value => value + 1);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not change center status.");
    } finally {
      setBusyId("");
    }
  }

  return <section className="mx-auto w-full max-w-7xl space-y-6">
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-2">
        <p className="text-sm font-semibold uppercase tracking-wide text-primary">Admin workspace</p>
        <h1 className="text-page font-bold tracking-tight text-heading">Recycling centers</h1>
        <p className="max-w-3xl leading-7">Manage the destinations Operators can select when recording recycling work.</p>
      </div>
      <Button type="button" className="min-h-11 shrink-0" onClick={createCenter}><Plus aria-hidden="true" />Add center</Button>
    </header>

    <form onSubmit={search} className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-[minmax(12rem,1fr)_12rem_auto] sm:items-end">
      <div className="space-y-2">
        <Label htmlFor="center-search">Search centers</Label>
        <Input id="center-search" value={searchInput} maxLength={100} onChange={event => setSearchInput(event.target.value)} placeholder="Name or address" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="center-status">Status</Label>
        <select id="center-status" value={status} onChange={event => { setStatus(event.target.value as typeof status); setPage(1); }}
          className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <option value="all">All centers</option><option value="active">Active only</option><option value="inactive">Inactive only</option>
        </select>
      </div>
      <Button type="submit" variant="outline" className="h-10"><Search aria-hidden="true" />Search</Button>
    </form>

    {error && <ErrorMessage onRetry={loadError?.key === queryKey ? () => setRefresh(n => n + 1) : undefined}>{error}</ErrorMessage>}
    {notice && <p className="text-sm font-medium text-primary" role="status">{notice}</p>}

    <div className="rounded-2xl border bg-card p-2 sm:p-4">
      {loading ? <p className="p-8 text-center text-sm text-muted-foreground" role="status">Loading recycling centers…</p> : centers.length ? <>
        <Table>
          <TableHeader><TableRow><TableHead>Center</TableHead><TableHead>Address</TableHead><TableHead>Status</TableHead><TableHead><span className="sr-only">Actions</span></TableHead></TableRow></TableHeader>
          <TableBody>{centers.map(center => <TableRow key={center.id}>
            <TableCell><div className="flex min-w-48 items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-primary"><Building2 aria-hidden="true" className="size-5" /></span>
              <span className="block truncate font-semibold text-heading">{center.name}</span>
            </div></TableCell>
            <TableCell className="max-w-96 truncate">{center.address}</TableCell>
            <TableCell><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${center.isActive ? "bg-emerald-100 text-emerald-800" : "bg-muted text-muted-foreground"}`}>{center.isActive ? "Active" : "Inactive"}</span></TableCell>
            <TableCell><div className="flex items-center justify-end gap-1">
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`View ${center.name}`} onClick={() => void viewDetails(center)}><Eye aria-hidden="true" /></Button>
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`Edit ${center.name}`} onClick={() => editCenter(center)}><Pencil aria-hidden="true" /></Button>
              <Button type="button" variant="ghost" size="sm" disabled={busyId === center.id} onClick={() => void toggleActive(center)}>
                {busyId === center.id ? "Saving…" : center.isActive ? "Deactivate" : "Activate"}
              </Button>
            </div></TableCell>
          </TableRow>)}</TableBody>
        </Table>
        <div className="flex flex-col gap-3 px-2 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">{total} {total === 1 ? "center" : "centers"} · Page {page} of {Math.max(1, totalPages)}</p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(current => current - 1)}>Previous</Button>
            <Button type="button" variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(current => current + 1)}>Next</Button>
          </div>
        </div>
      </> : <EmptyState
        title="No recycling centers found"
        description={query || status !== "all" ? "Try a different search or status filter." : "Add a center to make it available to Operators."}
        action={<Button type="button" onClick={createCenter}>Add center</Button>}
      />}
    </div>

    {formOpen && <RecyclingCenterFormDialog
      key={editing?.id ?? "new-center"}
      open
      center={editing}
      onOpenChange={setFormOpen}
      onSaved={() => setRefresh(value => value + 1)}
    />}

    <Dialog open={!!details} onOpenChange={open => { if (!open) { setDetails(null); setDetailsError(""); } }}>
      <DialogContent className="sm:max-w-lg">
        {details && <>
          <DialogHeader><DialogTitle>{details.name}</DialogTitle><DialogDescription>Recycling center details</DialogDescription></DialogHeader>
          {detailsLoading && <p role="status" className="text-sm text-muted-foreground">Refreshing details…</p>}
          {detailsError && <ErrorMessage>{detailsError}</ErrorMessage>}
          <p className="leading-7">{details.address}</p>
          <p className="text-sm text-muted-foreground">Status: {details.isActive ? "Active" : "Inactive"}</p>
          <p className="text-xs text-muted-foreground">Updated: {new Date(details.updatedAt).toLocaleString()}</p>
        </>}
      </DialogContent>
    </Dialog>
  </section>;
}
