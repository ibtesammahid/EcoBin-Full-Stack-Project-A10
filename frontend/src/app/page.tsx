"use client";

import { useEffect, useState } from "react";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000";

export default function Home() {
  const [status, setStatus] = useState("Checking API connection…");

  useEffect(() => {
    const controller = new AbortController();

    async function checkHealth() {
      try {
        const response = await fetch(`${apiUrl.replace(/\/$/, "")}/api/health`, {
          cache: "no-store",
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
        });
        if (!response.ok || (await response.json()).status !== "ok") {
          throw new Error("Health check failed");
        }
        setStatus("API online");
      } catch {
        if (!controller.signal.aborted) {
          setStatus("API unavailable. Check the backend connection and refresh.");
        }
      }
    }

    void checkHealth();
    return () => controller.abort();
  }, []);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col justify-center gap-4 px-6">
      <h1 className="text-4xl font-semibold tracking-tight">ECOBIN</h1>
      <p role="status" className="border-l-2 border-emerald-600 pl-3">{status}</p>
    </main>
  );
}
