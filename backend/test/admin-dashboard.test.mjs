import assert from "node:assert/strict";
import { once } from "node:events";
import { after, before, test } from "node:test";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { ObjectId } from "mongodb";
import { app } from "../src/app.ts";
import { connectDatabase } from "../src/db.ts";

let server;
let base;
let keys;
let sign;

before(async () => {
  const pair = await generateKeyPair("EdDSA");
  const jwk = await exportJWK(pair.publicKey);
  keys = createServer((_req, res) => res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ keys: [{ ...jwk, kid: "admindash", alg: "EdDSA" }] })));
  keys.listen(0, "127.0.0.1");
  await once(keys, "listening");
  const issuer = "http://127.0.0.1:" + keys.address().port;
  Object.assign(process.env, {
    MONGODB_URI: process.env.PAYMENT_TEST_MONGODB_URI || "mongodb://127.0.0.1:27017",
    NODE_ENV: "test",
    MONGODB_DB_DEV: "admindash_" + randomUUID(),
    BETTER_AUTH_URL: issuer,
    JWT_AUDIENCE: "ecobin-api",
    CLIENT_URL: "http://localhost:3000",
  });
  sign = (id) => new SignJWT({}).setProtectedHeader({ kid: "admindash", alg: "EdDSA" }).setSubject(id).setIssuer(issuer).setAudience("ecobin-api").setExpirationTime("10m").sign(pair.privateKey);
  if (process.env.PAYMENT_TEST_MONGODB_URI) {
    const { db } = await connectDatabase();
    await db.collection("user").insertMany([
      { _id: "admin-1", role: "ADMIN", isActive: true, name: "Admin" },
      { _id: "cust-1", role: "CUSTOMER", isActive: true, name: "Cust 1" },
      { _id: "cust-2", role: "CUSTOMER", isActive: true, name: "Cust 2" },
      { _id: "op-1", role: "OPERATOR", isActive: true, name: "Op 1", email: "op1@example.com" },
    ]);
  }
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (keys) await new Promise((resolve) => keys.close(resolve));
});

test("admin dashboard endpoints deny non-admin access", { skip: !process.env.PAYMENT_TEST_MONGODB_URI }, async () => {
  for (const path of ["/api/dashboard/admin", "/api/dashboard/admin/analytics"]) {
    const anon = await fetch(`${base}${path}`);
    assert.equal(anon.status, 401);
    const customer = await fetch(`${base}${path}`, { headers: { Authorization: `Bearer ${await sign("cust-1")}` } });
    assert.equal(customer.status, 403);
  }
});

test("admin dashboard aggregates real records, separates verified payments, and handles empty month", { skip: !process.env.PAYMENT_TEST_MONGODB_URI }, async () => {
  const { collections } = await connectDatabase();
  await collections.collectionRequests.deleteMany({ requestNumber: /^ADM-/ });
  await collections.payments.deleteMany({ requestNumber: /^ADM-/ });

  // A multi-item collected/completed order (2 items) in Jan 2026 (Asia/Dhaka).
  await collections.collectionRequests.insertOne({
    _id: new ObjectId(),
    requestNumber: "ADM-1",
    customerId: "cust-1",
    customerName: "Cust 1",
    customerPhone: "1",
    operatorId: "op-1",
    items: [
      { categoryId: new ObjectId(), categoryName: "Plastic", pricePerKg: 10, estimatedWeight: 1, actualWeight: 2, processingStatus: "PROCESSED", recycling: { recyclableWeight: 1.5, nonRecyclableWeight: 0.5, recyclingCenterName: "Center A", processedAt: new Date("2026-01-15T10:00:00.000Z") } },
      { categoryId: new ObjectId(), categoryName: "Paper", pricePerKg: 5, estimatedWeight: 1, actualWeight: 3, processingStatus: "PROCESSED", recycling: { recyclableWeight: 2, nonRecyclableWeight: 1, recyclingCenterName: "Center A", processedAt: new Date("2026-01-15T10:00:00.000Z") } },
    ],
    pickup: { address: "A", areaId: new ObjectId(), areaName: "Dhaka North", preferredDate: "2026-01-10", preferredTimeSlot: "Morning" },
    schedule: { confirmedDate: "2026-01-10", timeSlot: "Morning" },
    collection: { collectedAt: new Date("2026-01-10T06:00:00.000Z") },
    estimatedFee: 35,
    finalFee: 35,
    status: "COMPLETED",
    paymentStatus: "PAID",
    verifiedTransactionId: "pi_adm1",
    statusHistory: [],
    createdAt: new Date("2026-01-05T06:00:00.000Z"), // 2026-01 in Dhaka
    updatedAt: new Date("2026-01-15T10:00:00.000Z"),
    paidAt: new Date("2026-01-12T06:00:00.000Z"), // Jan Dhaka
    completedAt: new Date("2026-01-15T10:00:00.000Z"),
  });

  // Requested order in March 2026 (creates an empty month gap for Feb in month series? we check Feb absent).
  await collections.collectionRequests.insertOne({
    _id: new ObjectId(),
    requestNumber: "ADM-2",
    customerId: "cust-2",
    customerName: "Cust 2",
    customerPhone: "2",
    items: [{ categoryId: new ObjectId(), categoryName: "Glass", pricePerKg: 8, estimatedWeight: 1, processingStatus: "PENDING" }],
    pickup: { address: "B", areaId: new ObjectId(), areaName: "Dhaka South", preferredDate: "2026-03-10", preferredTimeSlot: "Morning" },
    estimatedFee: 8,
    status: "REQUESTED",
    paymentStatus: "UNPAID",
    statusHistory: [],
    createdAt: new Date("2026-03-01T06:00:00.000Z"),
    updatedAt: new Date("2026-03-01T06:00:00.000Z"),
  });

  // Scheduled order (counts in scheduled/total).
  await collections.collectionRequests.insertOne({
    _id: new ObjectId(),
    requestNumber: "ADM-3",
    customerId: "cust-1",
    customerName: "Cust 1",
    customerPhone: "1",
    operatorId: "op-1",
    items: [{ categoryId: new ObjectId(), categoryName: "Metal", pricePerKg: 30, estimatedWeight: 1, processingStatus: "PENDING" }],
    pickup: { address: "C", areaId: new ObjectId(), areaName: "Dhaka North", preferredDate: "2026-01-20", preferredTimeSlot: "Morning" },
    schedule: { confirmedDate: "2026-01-20", timeSlot: "Morning" },
    estimatedFee: 30,
    status: "SCHEDULED",
    paymentStatus: "UNPAID",
    statusHistory: [],
    createdAt: new Date("2026-01-08T06:00:00.000Z"),
    updatedAt: new Date("2026-01-08T06:00:00.000Z"),
  });

  // Verified payment for ADM-1.
  await collections.payments.insertOne({
    _id: new ObjectId(), requestId: new ObjectId(), customerId: "cust-1", requestNumber: "ADM-1",
    transactionId: "tx-adm1", gatewayTransactionId: "pi_adm1", amountMinor: 3500, amount: 35, currency: "bdt",
    status: "PAID", gatewayOutcome: "VERIFIED", paidAt: new Date("2026-01-12T06:00:00.000Z"), createdAt: new Date("2026-01-12T06:00:00.000Z"), updatedAt: new Date("2026-01-12T06:00:00.000Z"),
  });
  // Failed retry (must NOT count as verified revenue).
  await collections.payments.insertOne({
    _id: new ObjectId(), requestId: new ObjectId(), customerId: "cust-1", requestNumber: "ADM-1",
    transactionId: "tx-adm1-fail", gatewayTransactionId: "pi_adm1_fail", amountMinor: 3500, amount: 35, currency: "bdt",
    status: "FAILED", gatewayOutcome: "FAILED", createdAt: new Date("2026-01-11T06:00:00.000Z"), updatedAt: new Date("2026-01-11T06:00:00.000Z"),
  });
  // Pending/unverified (must NOT count).
  await collections.payments.insertOne({
    _id: new ObjectId(), requestId: new ObjectId(), customerId: "cust-2", requestNumber: "ADM-2",
    transactionId: "tx-adm2-pending", amountMinor: 800, amount: 8, currency: "bdt",
    status: "PENDING", gatewayOutcome: "PENDING", createdAt: new Date("2026-03-02T06:00:00.000Z"), updatedAt: new Date("2026-03-02T06:00:00.000Z"),
  });

  const overviewRes = await fetch(`${base}/api/dashboard/admin`, { headers: { Authorization: `Bearer ${await sign("admin-1")}` } });
  assert.equal(overviewRes.status, 200);
  const overview = await overviewRes.json();
  assert.equal(overview.totals.customers >= 2, true);
  assert.equal(overview.totals.operators >= 1, true);
  assert.equal(overview.totals.totalRequests, 3);
  assert.equal(overview.totals.requested, 1);
  assert.equal(overview.totals.scheduled, 1);
  assert.equal(overview.totals.completed, 1);
  assert.equal(overview.totals.collectedKg, 5); // 2 + 3 actual kg from ADM-1 (multi-item)
  assert.equal(overview.totals.recycledKg, 3.5); // 1.5 + 2
  assert.equal(overview.totals.verifiedRevenue, 35); // only verified PAID, not failed retry

  const analyticsRes = await fetch(`${base}/api/dashboard/admin/analytics`, { headers: { Authorization: `Bearer ${await sign("admin-1")}` } });
  assert.equal(analyticsRes.status, 200);
  const a = await analyticsRes.json();

  // Monthly requests: Jan and Mar present, Feb absent (empty month case).
  assert.deepEqual(a.monthlyRequests.find((m) => m.month === "2026-01"), { month: "2026-01", count: 2 });
  assert.deepEqual(a.monthlyRequests.find((m) => m.month === "2026-03"), { month: "2026-03", count: 1 });
  assert.equal(a.monthlyRequests.some((m) => m.month === "2026-02"), false);

  // Collected kg grouped by collection month (ADM-1 collected Jan).
  assert.deepEqual(a.monthlyCollectedKg, [{ month: "2026-01", kg: 5 }]);

  // Revenue grouped by paidAt month, only verified.
  assert.deepEqual(a.monthlyRevenue, [{ month: "2026-01", revenue: 35 }]);

  // Category kg from actual weights.
  const cats = new Map(a.categoryKg.map((c) => [c.name, c.kg]));
  assert.equal(cats.get("Plastic"), 2);
  assert.equal(cats.get("Paper"), 3);

  // Recycled vs non-recycled totals.
  assert.deepEqual(a.recycledVsNonRecyclable, [{ name: "Recycled", kg: 3.5 }, { name: "Non-recyclable", kg: 1.5 }]);

  // Status breakdown includes all statuses.
  const requested = a.statusBreakdown.find((s) => s.status === "REQUESTED");
  const completed = a.statusBreakdown.find((s) => s.status === "COMPLETED");
  assert.equal(requested.count, 1);
  assert.equal(completed.count, 1);

  // Area totals.
  const north = a.areaTotals.find((r) => r.area === "Dhaka North");
  assert.equal(north.requests, 2);
  assert.equal(north.collectedKg, 5); // only ADM-1 collected

  // Center performance.
  assert.deepEqual(a.centerPerformance, [{ name: "Center A", processedItems: 2, recycledKg: 3.5, nonRecyclableKg: 1.5 }]);

  // Per-operator stats endpoint.
  const statsRes = await fetch(`${base}/api/admin/operators/stats`, { headers: { Authorization: `Bearer ${await sign("admin-1")}` } });
  assert.equal(statsRes.status, 200);
  const stats = await statsRes.json();
  const op1 = stats.operators.find((o) => o.id === "op-1");
  assert.ok(op1);
  assert.equal(op1.assigned, 2);
  assert.equal(op1.completed, 1);
  assert.equal(op1.collectedKg, 5);
  assert.equal(op1.recycledKg, 3.5);
});
