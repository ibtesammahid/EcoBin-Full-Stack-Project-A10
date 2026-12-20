import { timingSafeEqual } from "node:crypto";
import { Router } from "express";
import { checkout } from "../payments/checkout.js";

function secretMatches(provided: string, expected: string) {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const cronRouter = Router();

// External cron (e.g. cron-job.org) calls this every minute. Protected by CRON_SECRET.
cronRouter.get("/reconcile-payments", async (request, response) => {
  const expected = process.env.CRON_SECRET?.trim();
  const header = request.header("authorization");
  const provided = header?.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";

  if (!expected || !provided || !secretMatches(provided, expected)) {
    response.status(401).json({ error: { code: "UNAUTHORIZED", message: "Invalid cron secret." } });
    return;
  }

  if (!process.env.STRIPE_SECRET_KEY) {
    response.json({ ok: true, skipped: "STRIPE_SECRET_KEY not configured" });
    return;
  }

  // Bounded, idempotent reconciliation; safe to run concurrently/repeatedly.
  await checkout.sweep({}, 25);
  response.json({ ok: true });
});
