"use client";

import { useEffect, useState } from "react";

interface Category {
  id: string;
  name: string;
}

const apiUrl = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000").replace(/\/$/, "");

export function ActiveCategories() {
  const [categories, setCategories] = useState<Category[] | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function loadCategories() {
      try {
        const response = await fetch(`${apiUrl}/api/categories?page=1&pageSize=12`, {
          cache: "no-store",
          credentials: "omit",
          signal: controller.signal,
          headers: { Accept: "application/json" },
        });
        if (!response.ok) throw new Error("Category request failed");
        const payload: unknown = await response.json();
        if (!payload || typeof payload !== "object" || !("categories" in payload) || !Array.isArray(payload.categories)) {
          throw new Error("Invalid category response");
        }
        const valid = payload.categories.filter((value): value is Category =>
          !!value && typeof value === "object" && "id" in value && typeof value.id === "string" &&
          "name" in value && typeof value.name === "string",
        );
        setCategories(valid.slice(0, 12));
      } catch {
        if (!controller.signal.aborted) setCategories([]);
      }
    }
    void loadCategories();
    return () => controller.abort();
  }, []);

  if (categories === null) return <p className="text-sm text-muted-foreground" role="status">Loading categories…</p>;
  if (!categories.length) return <p className="text-sm text-muted-foreground">No active categories are available yet.</p>;
  return <ul className="space-y-2 text-sm">{categories.map(category => <li key={category.id}>{category.name}</li>)}</ul>;
}
