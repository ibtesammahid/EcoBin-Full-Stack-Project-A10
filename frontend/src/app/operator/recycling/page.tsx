"use client";

import { useListQuery, ListControls, ListPages } from "@/components/shared/list-controls";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingButton } from "@/components/shared/loading-button";
import { EmptyState, ErrorMessage } from "@/components/shared/feedback";
import { RecyclingProgress, type SortedItem } from "@/components/shared/recycling-progress";

interface Item extends SortedItem {
  categoryId: string;
  categoryName: string;
  actualWeight?: number;
}
interface Work {
  _id: string;
  requestNumber: string;
  customerName: string;
  items: Item[];
}
interface Center {
  id: string;
  name: string;
}
async function read<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await apiFetch(path, { cache: "no-store", ...init });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error?.message || "Could not load recycling work.");
  return body;
}
function SortForm({
  item,
  centers,
  busy,
  save,
}: {
  item: Item;
  centers: Center[];
  busy: boolean;
  save: (body: object) => void;
}) {
  const [error, setError] = useState("");
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const recyclableWeight = Number(data.get("recyclable"));
    const nonRecyclableWeight = Number(data.get("residual"));
    if (
      item.actualWeight === undefined ||
      Math.round(recyclableWeight * 1000) + Math.round(nonRecyclableWeight * 1000) !==
        Math.round(item.actualWeight * 1000)
    ) {
      setError("The two weights must add up to the collected weight.");
      return;
    }
    setError("");
    const center = data.get("center"),
      notes = String(data.get("notes") ?? "").trim();
    save({
      recyclableWeight,
      nonRecyclableWeight,
      ...(center && { recyclingCenterId: center }),
      ...(notes && { notes }),
    });
  }
  return (
    <form onSubmit={submit}>
      <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
        <label>
          Recyclable kg
          <Input type="number" name="recyclable" required min="0" max={item.actualWeight} step="0.001" />
        </label>
        <label>
          Non-recyclable kg
          <Input type="number" name="residual" required min="0" max={item.actualWeight} step="0.001" />
        </label>
        <label>
          Recycling center (optional)
          <select className="block w-full rounded-md border p-2" name="center">
            <option value="">No center</option>
            {centers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Notes (optional)
          <Input name="notes" maxLength={500} />
        </label>
        {error && <ErrorMessage>{error}</ErrorMessage>}
        <Button type="submit">Save sorting</Button>
      </fieldset>
    </form>
  );
}

export default function OperatorRecyclingPage() {
  const list = useListQuery("oldest");
  const { params } = list;
  const [result, setResult] = useState<{ key: string; requests: Work[]; totalPages: number }>();
  const requests = result?.key === params ? result.requests : undefined;
  const [failure, setFailure] = useState<{ key: string; message: string }>();
  const loadError = failure?.key === params ? failure.message : "";
  const [centers, setCenters] = useState<Center[]>([]);
  const [error, setError] = useState("");
  const [centerError, setCenterError] = useState("");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, refresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    read<{ requests: Work[]; totalPages: number }>("/api/operator/recycling?" + params, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setResult({ ...data, key: params });
          setFailure(undefined);
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) setFailure({ key: params, message: e.message });
      });
    return () => controller.abort();
  }, [revision, params]);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const options: Center[] = [];
      let page = 1;
      while (!controller.signal.aborted) {
        const result = await read<{ recyclingCenters: Center[]; totalPages: number }>(
          "/api/recycling-centers?pageSize=100&page=" + page,
          { signal: controller.signal },
        );
        options.push(...result.recyclingCenters);
        if (page++ >= result.totalPages) break;
      }
      if (!controller.signal.aborted) {
        setCenters(options);
        setCenterError("");
      }
    }
    void load().catch(() => {
      if (!controller.signal.aborted) setCenterError("Center choices could not be loaded.");
    });
    return () => controller.abort();
  }, [revision]);
  async function save(work: Work, action: string, body: object) {
    if (busy) return;
    setBusy(work._id);
    setError("");
    setNotice("");
    try {
      await read("/api/operator/requests/" + work._id + "/" + action, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      setNotice(action === "complete" ? work.requestNumber + " completed." : "Sorting saved.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save recycling work.");
    } finally {
      refresh((n) => n + 1);
      setBusy("");
    }
  }
  return (
    <section className="space-y-5">
      <h1 className="text-page font-bold">Sorting and recycling</h1>
      <ListControls list={list} label="Request number or customer name" statuses={["PENDING", "PROCESSED"]} />
      {notice && <p role="status">{notice}</p>}
      {(error || loadError || centerError) && (
        <div>
          <ErrorMessage>{error || loadError || centerError}</ErrorMessage>
          <Button
            variant="outline"
            onClick={() => {
              setError("");
              refresh((n) => n + 1);
            }}
          >
            Refresh
          </Button>
        </div>
      )}
      {!requests && !error && !loadError && <p role="status">Loading assigned work…</p>}
      {requests?.length === 0 && (
        <EmptyState
          title="No paid pickups to sort"
          description="Assigned pickups appear here after payment is verified."
        />
      )}
      {requests?.map((work) => (
        <article className="space-y-4 rounded-xl border bg-card p-5" key={work._id}>
          <h2 className="font-semibold">
            <Link href={"/operator/requests/" + work._id} className="underline">
              {work.requestNumber}
            </Link>{" "}
            · {work.customerName}
          </h2>
          <RecyclingProgress items={work.items} />
          {work.items.map((i) => (
            <section className="space-y-2 border-t pt-3" key={i.categoryId}>
              <h3 className="font-semibold">
                {i.categoryName} · {i.actualWeight} kg collected
              </h3>
              {i.processingStatus === "PROCESSED" ? (
                <p>
                  Processed · {i.recycling?.recyclableWeight} kg recyclable ·{" "}
                  {i.recycling?.nonRecyclableWeight} kg non-recyclable {i.recycling?.recyclingCenterName}{" "}
                  {i.recycling?.notes}
                </p>
              ) : (
                <SortForm
                  item={i}
                  centers={centers}
                  busy={!!busy}
                  save={(body) => void save(work, "recycling/" + i.categoryId, body)}
                />
              )}
            </section>
          ))}
          <LoadingButton
            loading={busy === work._id}
            disabled={
              !!busy || !work.items.length || work.items.some((i) => i.processingStatus !== "PROCESSED")
            }
            onClick={() => void save(work, "complete", {})}
          >
            Complete request
          </LoadingButton>
        </article>
      ))}
      {requests && <ListPages page={list.page} totalPages={result?.totalPages ?? 0} />}
    </section>
  );
}
