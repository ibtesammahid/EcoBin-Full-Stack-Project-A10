"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { FilterX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SearchInput } from "./search-input";

const fields = ["q", "status", "paymentStatus", "sort", "page", "limit"] as const;
type Field = typeof fields[number];
const paymentStates = ["UNPAID", "PENDING", "PAID", "FAILED"];

function update(values: Partial<Record<Field, string>>) {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(values)) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  window.history.replaceState(null, "", url);
}

function setPage(page: number) {
  update({ page: page > 1 ? String(page) : "" });
}

export function useListQuery(defaultSort: string) {
  const search = useSearchParams();
  const params = new URLSearchParams();
  for (const key of fields) {
    const value = search.get(key);
    if (value) params.set(key, value);
  }
  const query = params.get("q") ?? "";
  const sort = params.get("sort") ?? defaultSort;
  const status = params.get("status") ?? "";
  const page = Number(params.get("page") ?? 1);
  params.set("limit", params.get("limit") ?? "10");
  return { query, sort, status, page, params: params.toString(), setPage, payment: params.get("paymentStatus") ?? "" };
}

export function ListControls({ list, label, statuses, payment = false, alphabetical = false, orderLabel = "Name" }: {
  list: ReturnType<typeof useListQuery>; label: string; statuses: readonly string[];
  payment?: boolean; alphabetical?: boolean; orderLabel?: string;
}) {
  const { query, sort, status } = list;
  const [draft, setDraft] = useState(query);
  const [previous, setPrevious] = useState(query);
  if (previous !== query) {
    setPrevious(query);
    setDraft(query);
  }
  useEffect(() => {
    if (draft.trim() === query) return;
    const timer = setTimeout(() => update({ q: draft.trim(), page: "" }), 300);
    return () => clearTimeout(timer);
  }, [draft, query]);
  function change(field: Field, value: string) {
    update({ q: draft.trim(), [field]: value, page: "" });
  }
  const selectClass = "block h-10 w-full rounded-xl border border-input bg-white px-3 text-sm text-foreground shadow-none outline-none transition-[border-color,box-shadow] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30";
  const hasFilters = !!(draft.trim() || status || list.payment || sort !== (alphabetical ? "asc" : "newest"));
  return <div className="space-y-4 rounded-2xl border border-border/80 bg-card p-4 shadow-sm shadow-black/[0.02] sm:p-5">
    <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-sm font-medium text-heading">Search</p>
        <SearchInput label={label} placeholder={label} value={draft} maxLength={100} onChange={e => setDraft(e.target.value)} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:w-auto lg:grid-cols-none lg:auto-cols-fr lg:grid-flow-col">
        <label className="space-y-2 text-sm font-medium text-heading">Status<select className={selectClass} value={status} onChange={e => change("status", e.target.value)}>
          <option value="">All statuses</option>
          {statuses.map(value => <option key={value} value={value}>{value.replaceAll("_", " ").toLowerCase()}</option>)}
        </select></label>
        {payment && <label className="space-y-2 text-sm font-medium text-heading">Payment<select className={selectClass} value={list.payment} onChange={e => change("paymentStatus", e.target.value)}>
          <option value="">All payments</option>{paymentStates.map(value => <option key={value}>{value}</option>)}
        </select></label>}
        <label className="space-y-2 text-sm font-medium text-heading">Sort<select className={selectClass} value={sort} onChange={e => change("sort", e.target.value)}>
          {alphabetical ? <><option value="asc">{orderLabel} A to Z</option><option value="desc">{orderLabel} Z to A</option></> :
            <><option value="newest">Newest first</option><option value="oldest">Oldest first</option></>}
        </select></label>
      </div>
      <Button variant="outline" className="h-10 rounded-xl lg:self-end" onClick={() => { setDraft(""); update({ q: "", status: "", paymentStatus: "", sort: "", page: "", limit: "" }); }}>
        <FilterX aria-hidden="true" className="size-4" /> Clear filters
      </Button>
    </div>
    {hasFilters && <p className="text-xs text-muted-foreground">Filters apply automatically.</p>}
  </div>;
}

export function ListPages({ page, totalPages }: { page: number; totalPages: number }) {
  const last = Math.max(1, totalPages);
  useEffect(() => { if (page > last) setPage(last); }, [page, last]);
  return <nav aria-label="Results pages" className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
    <span className="text-sm text-muted-foreground">Page <span className="font-medium text-heading">{Math.min(page, last)}</span> of <span className="font-medium text-heading">{last}</span></span>
    <div className="flex items-center gap-2">
      <Button variant="outline" className="rounded-xl" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
      <Button variant="outline" className="rounded-xl" disabled={page >= last} onClick={() => setPage(page + 1)}>Next</Button>
    </div>
  </nav>;
}
