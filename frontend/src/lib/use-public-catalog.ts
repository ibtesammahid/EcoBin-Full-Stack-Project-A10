"use client";

import { useCallback, useEffect, useState } from "react";
import {
  parseActiveAreas,
  parsePublicCategories,
  type PublicArea,
  type PublicCategory,
} from "./public-catalog.ts";

const apiUrl = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000").replace(/\/$/, "");
const timeout = 8000;

export function useActiveCategories(pageSize = 50) {
  const [categories, setCategories] = useState<PublicCategory[] | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => setAttempt(value => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setCategories(null);
      setError("");
      try {
        const response = await fetch(`${apiUrl}/api/categories?page=1&pageSize=${pageSize}`, {
          cache: "no-store",
          credentials: "omit",
          headers: { Accept: "application/json" },
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(timeout)]),
        });
        if (!response.ok) throw new Error("Category request failed");
        const result = parsePublicCategories(await response.json());
        if (result.error) throw new Error(result.error);
        if (!controller.signal.aborted) setCategories(result.items);
      } catch (cause) {
        if (!controller.signal.aborted) {
          setCategories([]);
          setError(cause instanceof Error ? cause.message : "Could not load categories.");
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt, pageSize]);

  return { categories, loading: categories === null && !error, error, reload };
}

export function useActiveAreas(pageSize = 50) {
  const [areas, setAreas] = useState<PublicArea[] | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => setAttempt(value => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setAreas(null);
      setTotal(null);
      setError("");
      try {
        const response = await fetch(`${apiUrl}/api/areas?page=1&pageSize=${pageSize}`, {
          cache: "no-store",
          credentials: "omit",
          headers: { Accept: "application/json" },
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(timeout)]),
        });
        if (!response.ok) throw new Error("Area request failed");
        const result = parseActiveAreas(await response.json());
        if (result.error) throw new Error(result.error);
        if (!controller.signal.aborted) {
          setAreas(result.items);
          setTotal(result.total);
        }
      } catch (cause) {
        if (!controller.signal.aborted) {
          setAreas([]);
          setTotal(null);
          setError(cause instanceof Error ? cause.message : "Could not load service areas.");
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt, pageSize]);

  return { areas, total, loading: areas === null && !error, error, reload };
}
