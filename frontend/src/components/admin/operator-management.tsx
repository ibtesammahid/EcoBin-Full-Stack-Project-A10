"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState, type FormEvent } from "react";
import { Controller, useForm } from "react-hook-form";
import { Eye, Pencil, Plus, Search, ShieldAlert, Trash2, UserRound } from "lucide-react";
import { EmptyState, ErrorMessage } from "@/components/shared/feedback";
import { ImageUploader } from "@/components/shared/image-uploader";
import { LoadingButton } from "@/components/shared/loading-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, validName, validPhone } from "@/lib/account-rules";
import { apiFetch } from "@/lib/api-client";

type Operator = {
  id: string; name: string; email: string; phone: string; image: string | null;
  isActive: boolean; assignedRequests: number; unresolvedRequests: number; createdAt?: string;
};
type OperatorList = { operators: Operator[]; page: number; total: number; totalPages: number };
type OperatorStats = { id: string; name: string; email: string; isActive: boolean; assigned: number; completed: number; collectedKg: number; recycledKg: number };
type Assignment = { id: string; requestNumber: string; status: string; createdAt?: string };
type AssignableRequest = { requestNumber: string; status: string; customerName: string; areaName: string; createdAt?: string };
type Detail = { operator: Operator; assignments: Assignment[] };
type CreateFields = { name: string; email: string; phone: string; password: string; confirmPassword: string; image: string };
type EditFields = { name: string; phone: string; image: string };

const pageSize = 10;

async function jsonResult(response: Response) {
  const value = await response.json() as { error?: { message?: string; unresolvedRequests?: number }; [key: string]: unknown };
  if (!response.ok) throw new Error(value.error?.message || "The operator request failed.");
  return value;
}

function formatDate(value?: string) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

export function OperatorManagement() {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const [snapshot, setSnapshot] = useState<{ key: string; value: OperatorList } | null>(null);
  const [loadError, setLoadError] = useState<{ key: string; message: string } | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [busyId, setBusyId] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Operator | null>(null);
  const [details, setDetails] = useState<Detail | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [assignable, setAssignable] = useState<AssignableRequest[]>([]);
  const [newAssignment, setNewAssignment] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [assignmentError, setAssignmentError] = useState("");
  const [deleteCandidate, setDeleteCandidate] = useState<Operator | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [stats, setStats] = useState<OperatorStats[] | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    apiFetch("/api/admin/operators/stats", { signal: controller.signal }).then(async (res) => {
      const body = await res.json() as { operators?: OperatorStats[] };
      if (res.ok && Array.isArray(body.operators) && !controller.signal.aborted) setStats(body.operators);
    }).catch(() => {});
    return () => controller.abort();
  }, [refresh]);

  const queryKey = JSON.stringify([page, pageSize, query, status, refresh]);
  const current = snapshot?.key === queryKey ? snapshot.value : null;
  const operators = current?.operators ?? [];
  const total = current?.total ?? 0;
  const totalPages = current?.totalPages ?? 0;
  const loading = !current && loadError?.key !== queryKey;
  const error = actionError || (loadError?.key === queryKey ? loadError.message : "");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize), status });
      if (query) params.set("q", query);
      try {
        const response = await apiFetch(`/api/admin/operators?${params}`, { signal: controller.signal });
        const result = await jsonResult(response) as OperatorList;
        if (!Array.isArray(result.operators)) throw new Error("Invalid operator response.");
        if (controller.signal.aborted) return;
        setSnapshot({ key: queryKey, value: result });
        setLoadError(null);
        if (result.totalPages > 0 && page > result.totalPages) setPage(result.totalPages);
      } catch (cause) {
        if (!controller.signal.aborted) setLoadError({ key: queryKey, message: cause instanceof Error ? cause.message : "Could not load operators." });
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

  async function viewDetails(operator: Operator) {
    setDetails({ operator, assignments: [] });
    setAssignable([]);
    setNewAssignment("");
    setAssignmentError("");
    setDetailsLoading(true);
    setDetailsError("");
    const controller = new AbortController();
    try {
      const [detailResponse, assignableResponse] = await Promise.all([
        apiFetch(`/api/admin/operators/${operator.id}`, { signal: controller.signal }),
        apiFetch(`/api/admin/operators/${operator.id}/assignable`, { signal: controller.signal }),
      ]);
      const detail = await jsonResult(detailResponse) as Detail;
      const choices = await jsonResult(assignableResponse) as { requests: AssignableRequest[] };
      setDetails(current => current?.operator.id === operator.id ? detail : current);
      setAssignable(choices.requests);
    } catch (cause) {
      setDetailsError(cause instanceof Error ? cause.message : "Could not load operator details.");
    } finally {
      setDetailsLoading(false);
    }
  }

  async function assignRequest() {
    if (!details || !newAssignment) return;
    setAssigning(true);
    setAssignmentError("");
    try {
      const response = await apiFetch(`/api/admin/operators/${details.operator.id}/assignments`, {
        method: "POST", body: JSON.stringify({ requestNumber: newAssignment }),
      });
      const result = await jsonResult(response) as { operator: Operator; assignment: Assignment };
      setDetails(current => current?.operator.id === details.operator.id ? {
        operator: { ...current.operator, ...result.operator },
        assignments: [result.assignment, ...current.assignments.filter(item => item.requestNumber !== result.assignment.requestNumber)].slice(0, 20),
      } : current);
      setAssignable(current => current.filter(item => item.requestNumber !== result.assignment.requestNumber));
      setNewAssignment("");
      setNotice(`${result.assignment.requestNumber} was assigned to ${details.operator.name}.`);
      setRefresh(value => value + 1);
    } catch (cause) {
      setAssignmentError(cause instanceof Error ? cause.message : "Could not assign the collection request.");
    } finally {
      setAssigning(false);
    }
  }

  async function toggleActive(operator: Operator) {
    setBusyId(operator.id);
    setActionError("");
    setNotice("");
    try {
      const response = await apiFetch(`/api/admin/operators/${operator.id}`, {
        method: "PATCH", body: JSON.stringify({ isActive: !operator.isActive }),
      });
      const result = await jsonResult(response) as { operator: Operator };
      setNotice(result.operator.isActive ? `${operator.name} is active.` : `${operator.name} was deactivated. They can no longer access the API or receive new assignments.`);
      setRefresh(value => value + 1);
      setDetails(current => current?.operator.id === operator.id ? { ...current, operator: { ...current.operator, ...result.operator } } : current);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not update operator status.");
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
      const response = await apiFetch(`/api/admin/operators/${deleteCandidate.id}`, { method: "DELETE" });
      await jsonResult(response);
      setNotice(`${deleteCandidate.name} was deleted.`);
      setDeleteCandidate(null);
      setRefresh(value => value + 1);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not delete operator.");
      setDeleteCandidate(null);
    } finally {
      setDeleting(false);
    }
  }

  return <section className="mx-auto w-full max-w-7xl space-y-6">
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-2">
        <p className="text-sm font-semibold uppercase tracking-wide text-primary">Admin workspace</p>
        <h1 className="text-page font-bold tracking-tight text-heading">Operators</h1>
        <p className="max-w-3xl leading-7">Create operator accounts, review assignments, and manage access. Inactive operators cannot sign in to the API or receive new assignments.</p>
      </div>
      <Button type="button" className="min-h-11 shrink-0" onClick={() => setCreateOpen(true)}><Plus aria-hidden="true" />Create operator</Button>
    </header>

    <form onSubmit={search} className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-[minmax(12rem,1fr)_12rem_auto] sm:items-end">
      <div className="space-y-2">
        <Label htmlFor="operator-search">Search operators</Label>
        <Input id="operator-search" value={searchInput} maxLength={100} onChange={event => setSearchInput(event.target.value)} placeholder="Name, email or phone" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="operator-status">Status</Label>
        <select id="operator-status" value={status} onChange={event => { setStatus(event.target.value as typeof status); setPage(1); }}
          className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <option value="all">All operators</option><option value="active">Active only</option><option value="inactive">Inactive only</option>
        </select>
      </div>
      <Button type="submit" variant="outline" className="h-10"><Search aria-hidden="true" />Search</Button>
    </form>

    {error && <ErrorMessage>{error}</ErrorMessage>}
    {notice && <p className="text-sm font-medium text-primary" role="status">{notice}</p>}

    <div className="rounded-2xl border bg-card p-4 sm:p-5 space-y-3">
      <div><h2 className="text-xl font-semibold">Operator performance</h2><p className="text-sm text-muted-foreground">Assigned/completed requests and actual collected/recycled kg per operator.</p></div>
      {!stats ? <p className="text-sm text-muted-foreground" role="status">Loading operator stats?</p> : stats.length === 0 ? <EmptyState title="No operators yet" description="Operator stats will appear when operator accounts exist." /> : (
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="py-2 pr-3">Operator</th><th className="py-2 pr-3">Assigned</th><th className="py-2 pr-3">Completed</th><th className="py-2 pr-3">Collected kg</th><th className="py-2">Recycled kg</th></tr></thead><tbody>
          {stats.map((row) => <tr key={row.id} className="border-b last:border-0"><td className="py-2 pr-3"><span className="font-medium">{row.name}</span><span className="block text-xs text-muted-foreground">{row.email}{row.isActive ? "" : " ? Inactive"}</span></td><td className="py-2 pr-3">{row.assigned}</td><td className="py-2 pr-3">{row.completed}</td><td className="py-2 pr-3">{row.collectedKg}</td><td className="py-2">{row.recycledKg}</td></tr>)}
        </tbody></table></div>
      )}
    </div>

    <div className="rounded-2xl border bg-card p-2 sm:p-4">
      {loading ? <p className="p-8 text-center text-sm text-muted-foreground" role="status">Loading operators…</p> : operators.length ? <>
        <Table>
          <TableHeader><TableRow><TableHead>Operator</TableHead><TableHead>Phone</TableHead><TableHead>Assignments</TableHead><TableHead>Status</TableHead><TableHead><span className="sr-only">Actions</span></TableHead></TableRow></TableHeader>
          <TableBody>{operators.map(operator => <TableRow key={operator.id}>
            <TableCell>
              <div className="flex min-w-48 items-center gap-3">
                {operator.image ? <Image unoptimized src={operator.image} alt="" width={40} height={40} className="size-10 shrink-0 rounded-full border object-cover" />
                  : <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-primary"><UserRound aria-hidden="true" className="size-5" /></span>}
                <span className="min-w-0"><span className="block truncate font-semibold text-heading">{operator.name}</span><span className="block truncate text-xs text-muted-foreground">{operator.email}</span></span>
              </div>
            </TableCell>
            <TableCell>{operator.phone || "—"}</TableCell>
            <TableCell><span className="block">{operator.assignedRequests} total</span><span className="block text-xs text-muted-foreground">{operator.unresolvedRequests} unresolved</span></TableCell>
            <TableCell><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${operator.isActive ? "bg-emerald-100 text-emerald-800" : "bg-muted text-muted-foreground"}`}>{operator.isActive ? "Active" : "Inactive"}</span></TableCell>
            <TableCell><div className="flex items-center justify-end gap-1">
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`View ${operator.name}`} onClick={() => void viewDetails(operator)}><Eye aria-hidden="true" /></Button>
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`Edit ${operator.name}`} onClick={() => setEditing(operator)}><Pencil aria-hidden="true" /></Button>
              <Button type="button" variant="ghost" size="sm" disabled={busyId === operator.id} onClick={() => void toggleActive(operator)}>{busyId === operator.id ? "Saving…" : operator.isActive ? "Deactivate" : "Activate"}</Button>
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`Delete ${operator.name}`} onClick={() => setDeleteCandidate(operator)}><Trash2 aria-hidden="true" className="text-destructive" /></Button>
            </div></TableCell>
          </TableRow>)}</TableBody>
        </Table>
        <div className="flex flex-col gap-3 px-2 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">{total} {total === 1 ? "operator" : "operators"} · Page {page} of {Math.max(1, totalPages)}</p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
            <Button type="button" variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>Next</Button>
          </div>
        </div>
      </> : <EmptyState title="No operators found" description={query || status !== "all" ? "Try a different search or status filter." : "Create an operator account to assign collection work."} action={<Button type="button" onClick={() => setCreateOpen(true)}>Create operator</Button>} />}
    </div>

    <CreateOperatorDialog open={createOpen} onOpenChange={setCreateOpen} onSaved={name => { setNotice(`Operator account created for ${name}.`); setRefresh(value => value + 1); }} />
    {editing && <EditOperatorDialog key={editing.id} operator={editing} onOpenChange={open => { if (!open) setEditing(null); }} onSaved={name => { setNotice(`${name} was updated.`); setEditing(null); setRefresh(value => value + 1); }} />}

    <Dialog open={!!details} onOpenChange={open => { if (!open) { setDetails(null); setDetailsError(""); setAssignable([]); setNewAssignment(""); setAssignmentError(""); } }}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        {details && <>
          <DialogHeader>
            <DialogTitle>{details.operator.name}</DialogTitle>
            <DialogDescription>Operator account details and assignment summary.</DialogDescription>
          </DialogHeader>
          {detailsLoading && <p role="status" className="text-sm text-muted-foreground">Refreshing details…</p>}
          {detailsError && <ErrorMessage>{detailsError}</ErrorMessage>}
          <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
            {details.operator.image ? <Image unoptimized src={details.operator.image} alt="" width={96} height={96} className="size-24 rounded-xl border object-cover" />
              : <span className="grid size-24 place-items-center rounded-xl bg-muted text-primary"><UserRound aria-hidden="true" className="size-10" /></span>}
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="font-semibold text-heading">Email</dt><dd className="break-all">{details.operator.email}</dd></div>
              <div><dt className="font-semibold text-heading">Phone</dt><dd>{details.operator.phone || "—"}</dd></div>
              <div><dt className="font-semibold text-heading">Status</dt><dd>{details.operator.isActive ? "Active" : "Inactive"}</dd></div>
              <div><dt className="font-semibold text-heading">Created</dt><dd>{formatDate(details.operator.createdAt)}</dd></div>
            </dl>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border p-4"><p className="text-sm text-muted-foreground">Assigned requests</p><p className="text-2xl font-bold text-heading">{details.operator.assignedRequests}</p></div>
            <div className="rounded-xl border p-4"><p className="text-sm text-muted-foreground">Unresolved requests</p><p className="text-2xl font-bold text-heading">{details.operator.unresolvedRequests}</p><p className="mt-1 text-xs text-muted-foreground">Unresolved work blocks deactivation.</p></div>
          </div>
          <div className="space-y-3 rounded-xl border p-4">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-heading">New assignment</h3>
              <p className="text-xs text-muted-foreground">Unassigned, unresolved requests are read from the collection request records.</p>
            </div>
            {!details.operator.isActive ? <p className="text-sm text-muted-foreground">Reactivate this operator before assigning new work.</p> : assignable.length ? <>
              <div className="space-y-2">
                <Label htmlFor="operator-assignment">Available collection request</Label>
                <select id="operator-assignment" value={newAssignment} onChange={event => setNewAssignment(event.target.value)}
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                  <option value="">Choose a request</option>
                  {assignable.map(item => <option key={item.requestNumber} value={item.requestNumber}>
                    {item.requestNumber} · {item.customerName} · {item.areaName || "Area unavailable"}
                  </option>)}
                </select>
              </div>
              {assignmentError && <ErrorMessage>{assignmentError}</ErrorMessage>}
              <LoadingButton type="button" loading={assigning} disabled={!newAssignment} onClick={() => void assignRequest()}>Assign request</LoadingButton>
            </> : <p className="text-sm text-muted-foreground">No unassigned collection requests are available right now.</p>}
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-heading">Recent assignments</h3>
            {details.assignments.length ? <ul className="divide-y rounded-xl border">{details.assignments.map(item => <li key={item.requestNumber} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <Link className="font-medium text-heading underline" href={"/admin/requests/"+item.id}>{item.requestNumber}</Link>
              <span className="text-muted-foreground">{item.status}</span>
              <span className="text-muted-foreground">{formatDate(item.createdAt)}</span>
            </li>)}</ul> : <p className="text-sm text-muted-foreground">No assignments recorded for this operator.</p>}
          </div>
        </>}
      </DialogContent>
    </Dialog>

    <AlertDialog open={!!deleteCandidate} onOpenChange={open => { if (!open && !deleting) setDeleteCandidate(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2"><ShieldAlert aria-hidden="true" className="size-5 text-destructive" />Delete operator account?</AlertDialogTitle>
          <AlertDialogDescription>Only unused operator accounts can be deleted. Accounts with request history are kept for record integrity; deactivate them after work is resolved instead.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
          <AlertDialogAction disabled={deleting} className="bg-destructive text-white hover:bg-destructive/90" onClick={event => { event.preventDefault(); void confirmDelete(); }}>{deleting ? "Checking…" : "Delete operator"}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </section>;
}

function CreateOperatorDialog({ open, onOpenChange, onSaved }: { open: boolean; onOpenChange: (open: boolean) => void; onSaved: (name: string) => void }) {
  const [message, setMessage] = useState("");
  const { register, handleSubmit, getValues, reset, control, formState: { errors, isSubmitting } } = useForm<CreateFields>({ defaultValues: { name: "", email: "", phone: "", password: "", confirmPassword: "", image: "" } });
  const submit = handleSubmit(async fields => {
    setMessage("");
    try {
      const response = await fetch("/api/admin/operators", {
        method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ ...fields, image: fields.image || null }),
      });
      const result = await response.json() as { operator?: { name: string }; error?: { message?: string } };
      if (!response.ok || !result.operator) throw new Error(result.error?.message || "Could not create operator account.");
      reset();
      onOpenChange(false);
      onSaved(result.operator.name);
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "Could not create operator account.");
    }
  });
  return <Dialog open={open} onOpenChange={next => { if (!isSubmitting) { if (!next) { setMessage(""); reset(); } onOpenChange(next); } }}>
    <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
      <DialogHeader><DialogTitle>Create operator account</DialogTitle><DialogDescription>The operator is created with the OPERATOR role and an active account status.</DialogDescription></DialogHeader>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {message && <ErrorMessage>{message}</ErrorMessage>}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="create-operator-name">Full name</Label><Input id="create-operator-name" aria-invalid={!!errors.name} {...register("name", { required: "Name is required.", validate: value => validName(value) || "Enter a full name of 2 to 100 characters." })} />{errors.name && <p className="text-sm text-destructive" role="alert">{errors.name.message}</p>}</div>
          <div className="space-y-2"><Label htmlFor="create-operator-email">Email</Label><Input id="create-operator-email" type="email" aria-invalid={!!errors.email} {...register("email", { required: "Email is required.", pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Enter a valid email address." } })} />{errors.email && <p className="text-sm text-destructive" role="alert">{errors.email.message}</p>}</div>
          <div className="space-y-2 sm:col-span-2"><Label htmlFor="create-operator-phone">Phone</Label><Input id="create-operator-phone" type="tel" aria-invalid={!!errors.phone} {...register("phone", { required: "Phone is required.", validate: value => validPhone(value) || "Enter a phone number with 7 to 15 digits." })} />{errors.phone && <p className="text-sm text-destructive" role="alert">{errors.phone.message}</p>}</div>
          <div className="space-y-2 sm:col-span-2"><Controller control={control} name="image" render={({ field }) => <ImageUploader purpose="operatorAvatar" value={field.value || null} onChange={value => field.onChange(value ?? "")} />} /></div>
          <div className="space-y-2"><Label htmlFor="create-operator-password">Temporary password</Label><Input id="create-operator-password" type="password" autoComplete="new-password" aria-invalid={!!errors.password} {...register("password", { required: "Password is required.", minLength: { value: MIN_PASSWORD_LENGTH, message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` }, maxLength: { value: MAX_PASSWORD_LENGTH, message: `Password must be at most ${MAX_PASSWORD_LENGTH} characters.` } })} />{errors.password && <p className="text-sm text-destructive" role="alert">{errors.password.message}</p>}</div>
          <div className="space-y-2"><Label htmlFor="create-operator-confirm">Confirm password</Label><Input id="create-operator-confirm" type="password" autoComplete="new-password" aria-invalid={!!errors.confirmPassword} {...register("confirmPassword", { required: "Confirm the password.", validate: value => value === getValues("password") || "Passwords must match." })} />{errors.confirmPassword && <p className="text-sm text-destructive" role="alert">{errors.confirmPassword.message}</p>}</div>
        </div>
        <LoadingButton type="submit" className="min-h-11 w-full sm:w-auto" loading={isSubmitting}>Create operator</LoadingButton>
      </form>
    </DialogContent>
  </Dialog>;
}

function EditOperatorDialog({ operator, onOpenChange, onSaved }: { operator: Operator; onOpenChange: (open: boolean) => void; onSaved: (name: string) => void }) {
  const [message, setMessage] = useState("");
  const { register, handleSubmit, control, formState: { errors, isSubmitting } } = useForm<EditFields>({ defaultValues: { name: operator.name, phone: operator.phone, image: operator.image ?? "" } });
  const submit = handleSubmit(async fields => {
    setMessage("");
    try {
      const response = await apiFetch(`/api/admin/operators/${operator.id}`, {
        method: "PATCH", body: JSON.stringify({ name: fields.name.trim(), phone: fields.phone.trim(), image: fields.image || null }),
      });
      const result = await jsonResult(response) as { operator?: { name: string } };
      onSaved(result.operator?.name ?? fields.name.trim());
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "Could not update operator.");
    }
  });
  return <Dialog open onOpenChange={next => { if (!isSubmitting) onOpenChange(next); }}>
    <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
      <DialogHeader><DialogTitle>Edit operator</DialogTitle><DialogDescription>Update contact details or avatar. Email and role remain managed by the account record.</DialogDescription></DialogHeader>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {message && <ErrorMessage>{message}</ErrorMessage>}
        <div className="space-y-2"><Label htmlFor="edit-operator-name">Full name</Label><Input id="edit-operator-name" aria-invalid={!!errors.name} {...register("name", { required: "Name is required.", validate: value => validName(value) || "Enter a full name of 2 to 100 characters." })} />{errors.name && <p className="text-sm text-destructive" role="alert">{errors.name.message}</p>}</div>
        <div className="space-y-2"><Label htmlFor="edit-operator-phone">Phone</Label><Input id="edit-operator-phone" type="tel" aria-invalid={!!errors.phone} {...register("phone", { required: "Phone is required.", validate: value => validPhone(value) || "Enter a phone number with 7 to 15 digits." })} />{errors.phone && <p className="text-sm text-destructive" role="alert">{errors.phone.message}</p>}</div>
        <Controller control={control} name="image" render={({ field }) => <ImageUploader purpose="operatorAvatar" value={field.value || null} onChange={value => field.onChange(value ?? "")} />} />
        <div className="flex gap-3">
          <Button type="button" variant="outline" disabled={isSubmitting} onClick={() => onOpenChange(false)}>Cancel</Button>
          <LoadingButton type="submit" loading={isSubmitting}>Save changes</LoadingButton>
        </div>
      </form>
    </DialogContent>
  </Dialog>;
}
