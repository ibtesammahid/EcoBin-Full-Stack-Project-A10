"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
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
  const selectClass = "block h-9 rounded-md border bg-background px-2";
  return <div className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-4">
    <SearchInput label={label} placeholder={label} value={draft} maxLength={100} onChange={e => setDraft(e.target.value)} />
    <label>Status<select className={selectClass} value={status} onChange={e => change("status", e.target.value)}>
      <option value="">All statuses</option>
      {statuses.map(value => <option key={value} value={value}>{value.replaceAll("_", " ").toLowerCase()}</option>)}
    </select></label>
    {payment && <label>Payment<select className={selectClass} value={list.payment} onChange={e => change("paymentStatus", e.target.value)}>
      <option value="">All payments</option>{paymentStates.map(value => <option key={value}>{value}</option>)}
    </select></label>}
    <label>Sort<select className={selectClass} value={sort} onChange={e => change("sort", e.target.value)}>
      {alphabetical ? <><option value="asc">{orderLabel} A to Z</option><option value="desc">{orderLabel} Z to A</option></> :
        <><option value="newest">Newest first</option><option value="oldest">Oldest first</option></>}
    </select></label>
    <Button variant="outline" onClick={() => { setDraft(""); update({ q: "", status: "", paymentStatus: "", sort: "", page: "", limit: "" }); }}>Clear filters</Button>
  </div>;
}

export function ListPages({ page, totalPages }: { page: number; totalPages: number }) {
  const last = Math.max(1, totalPages);
  useEffect(() => { if (page > last) setPage(last); }, [page, last]);
  return <nav aria-label="Results pages" className="flex items-center gap-3">
    <Button variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
    <span>Page {Math.min(page, last)} of {last}</span>
    <Button variant="outline" disabled={page >= last} onClick={() => setPage(page + 1)}>Next</Button>
  </nav>;
}
