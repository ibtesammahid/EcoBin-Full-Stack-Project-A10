"use client";

import Link from "next/link";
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
        if (!response.ok || (await response.json()).status !== "ok") throw new Error("Health check failed");
        setStatus("API online");
      } catch {
        if (!controller.signal.aborted) setStatus("API unavailable. Check the backend connection and refresh.");
      }
    }
    void checkHealth();
    return () => controller.abort();
  }, []);

  return <main>
    <section className="relative overflow-hidden border-b bg-gradient-to-br from-emerald-50 via-background to-lime-50">
      <div className="mx-auto grid min-h-[32rem] w-full max-w-7xl items-center gap-10 px-gutter py-16 lg:grid-cols-[1.2fr_0.8fr] lg:py-24">
        <div className="space-y-7">
          <p className="inline-flex rounded-full border border-emerald-200 bg-white/80 px-4 py-2 text-sm font-semibold text-primary">A cleaner path from pickup to recycling</p>
          <h1 className="max-w-3xl text-page font-bold leading-tight tracking-tight text-heading">Waste collection that works for your community.</h1>
          <p className="max-w-2xl text-lg leading-8">Arrange a pickup, track your requests, and discover responsible recycling options—all in one place.</p>
          <div className="flex flex-wrap gap-3">
            <Link className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground hover:bg-primary/90" href="/register">Get started</Link>
            <Link className="inline-flex min-h-11 items-center justify-center rounded-xl border bg-card px-5 py-3 font-semibold text-heading hover:bg-muted" href="/#services">Explore services</Link>
          </div>
          <p role="status" className="inline-flex rounded-lg border-l-2 border-emerald-600 bg-white/70 px-4 py-2 text-sm">{status}</p>
        </div>
        <div aria-hidden="true" className="mx-auto grid aspect-square w-full max-w-sm place-items-center rounded-[3rem] bg-emerald-100/80 p-8 shadow-inner sm:max-w-md">
          <div className="grid aspect-square w-full place-items-center rounded-full border-2 border-dashed border-emerald-700/30 bg-white/70 text-center">
            <div className="space-y-3 px-8">
              <span className="text-7xl">♻</span>
              <p className="text-2xl font-semibold text-heading">Reuse · Recycle · Renew</p>
              <p className="text-sm">Better habits, one collection at a time</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section id="about" className="scroll-mt-24 border-b bg-background px-gutter py-section">
      <div className="mx-auto max-w-4xl space-y-5 text-center">
        <p className="text-sm font-bold uppercase tracking-widest text-primary">About ECOBIN</p>
        <h2 className="text-section font-bold text-heading">Making responsible disposal easier</h2>
        <p className="text-lg leading-8">ECOBIN brings residents, collection operators, and recycling services together to make waste pickup easier to arrange and simpler to follow.</p>
      </div>
    </section>

    <section id="services" className="scroll-mt-24 border-b bg-muted/50 px-gutter py-section">
      <div className="mx-auto max-w-7xl space-y-8">
        <div className="mx-auto max-w-2xl space-y-3 text-center">
          <p className="text-sm font-bold uppercase tracking-widest text-primary">Services</p>
          <h2 className="text-section font-bold text-heading">From request to responsible recovery</h2>
        </div>
        <div className="card-grid">
          {[
            ["Collection requests", "Arrange a pickup and keep the request details in one place."],
            ["Request tracking", "Follow request progress and scheduled collection updates."],
            ["Recycling options", "Connect collected materials with recycling and recovery."],
          ].map(([title, description]) => <article key={title} className="rounded-2xl border bg-card p-6 shadow-sm">
            <h3 className="text-xl font-semibold text-heading">{title}</h3>
            <p className="mt-3 leading-7">{description}</p>
          </article>)}
        </div>
      </div>
    </section>

    <section id="categories" className="scroll-mt-24 px-gutter py-section">
      <div className="mx-auto max-w-5xl space-y-5 text-center">
        <p className="text-sm font-bold uppercase tracking-widest text-primary">Categories</p>
        <h2 className="text-section font-bold text-heading">Materials accepted for collection</h2>
        <p className="mx-auto max-w-2xl leading-7">Active material categories will be listed here as they become available. Sign in to arrange a pickup when the service is available in your area.</p>
        <Link className="inline-flex min-h-11 items-center rounded-xl border bg-card px-5 py-3 font-semibold text-primary hover:bg-muted" href="/register">Create an account</Link>
      </div>
    </section>
  </main>;
}
