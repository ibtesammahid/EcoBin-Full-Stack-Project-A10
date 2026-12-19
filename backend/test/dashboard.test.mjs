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
let issuer;
let sign;

before(async () => {
  const pair = await generateKeyPair("EdDSA");
  const jwk = await exportJWK(pair.publicKey);
  keys = createServer((_req, res) => res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ keys: [{ ...jwk, kid: "dash", alg: "EdDSA" }] })));
  keys.listen(0, "127.0.0.1");
  await once(keys, "listening");
  issuer = "http://127.0.0.1:" + keys.address().port;
  Object.assign(process.env, {
    MONGODB_URI: process.env.PAYMENT_TEST_MONGODB_URI || "mongodb://127.0.0.1:27017",
    NODE_ENV: "test",
    MONGODB_DB_DEV: "dash_" + randomUUID(),
    BETTER_AUTH_URL: issuer,
    JWT_AUDIENCE: "ecobin-api",
    CLIENT_URL: "http://localhost:3000",
  });
  sign = (id) => new SignJWT({}).setProtectedHeader({ kid: "dash", alg: "EdDSA" }).setSubject(id).setIssuer(issuer).setAudience("ecobin-api").setExpirationTime("10m").sign(pair.privateKey);
  if (process.env.PAYMENT_TEST_MONGODB_URI) {
    const { db } = await connectDatabase();
    await db.collection("user").insertMany([
      { _id: "cust-a", role: "CUSTOMER", isActive: true, name: "Alice" },
      { _id: "cust-b", role: "CUSTOMER", isActive: true, name: "Bob" },
      { _id: "op-1", role: "OPERATOR", isActive: true, name: "Op" },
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

test("customer dashboard requires JWT customer role", { skip: !process.env.PAYMENT_TEST_MONGODB_URI }, async () => {
  const anon = await fetch(`${base}/api/dashboard/customer`);
  assert.equal(anon.status, 401);
  const op = await fetch(`${base}/api/dashboard/customer`, { headers: { Authorization: `Bearer ${await sign("op-1")}` } });
  assert.equal(op.status, 403);
});

test("customer dashboard returns only the verified customer's totals and reminders", { skip: !process.env.PAYMENT_TEST_MONGODB_URI }, async () => {
  const { collections } = await connectDatabase();
  const now = new Date("2026-01-02T00:00:00.000Z");
  await collections.collectionRequests.deleteMany({ requestNumber: /^DASH-/ });
  await collections.payments.deleteMany({ requestNumber: /^DASH-/ });

  await collections.collectionRequests.insertMany([
    { _id: new ObjectId(), requestNumber: "DASH-A1", customerId: "cust-a", customerName: "Alice", customerPhone: "1", items: [{ categoryId: new ObjectId(), categoryName: "Plastic", pricePerKg: 10, estimatedWeight: 1, actualWeight: 2, processingStatus: "PENDING" }], pickup: { address: "A", areaId: new ObjectId(), areaName: "North", preferredDate: "2026-01-03", preferredTimeSlot: "Morning" }, estimatedFee: 10, finalFee: 20, status: "COMPLETED", paymentStatus: "PAID", statusHistory: [], createdAt: now, updatedAt: now },
    { _id: new ObjectId(), requestNumber: "DASH-A2", customerId: "cust-a", customerName: "Alice", customerPhone: "1", items: [{ categoryId: new ObjectId(), categoryName: "Paper", pricePerKg: 5, estimatedWeight: 1, actualWeight: 3, processingStatus: "PENDING" }], pickup: { address: "A", areaId: new ObjectId(), areaName: "North", preferredDate: "2026-01-03", preferredTimeSlot: "Morning" }, estimatedFee: 5, finalFee: 15, status: "AWAITING_PAYMENT", paymentStatus: "UNPAID", statusHistory: [], createdAt: new Date("2026-01-03T00:00:00.000Z"), updatedAt: new Date("2026-01-03T00:00:00.000Z") },
    { _id: new ObjectId(), requestNumber: "DASH-A3", customerId: "cust-a", customerName: "Alice", customerPhone: "1", items: [{ categoryId: new ObjectId(), categoryName: "Glass", pricePerKg: 5, estimatedWeight: 1, processingStatus: "PENDING" }], pickup: { address: "A", areaId: new ObjectId(), areaName: "North", preferredDate: "2026-01-04", preferredTimeSlot: "Morning" }, estimatedFee: 5, status: "REQUESTED", paymentStatus: "UNPAID", statusHistory: [], createdAt: new Date("2026-01-04T00:00:00.000Z"), updatedAt: new Date("2026-01-04T00:00:00.000Z") },
    { _id: new ObjectId(), requestNumber: "DASH-A4", customerId: "cust-a", customerName: "Alice", customerPhone: "1", items: [{ categoryId: new ObjectId(), categoryName: "Metal", pricePerKg: 5, estimatedWeight: 1, processingStatus: "PENDING" }], pickup: { address: "A", areaId: new ObjectId(), areaName: "North", preferredDate: "2026-01-05", preferredTimeSlot: "Morning" }, estimatedFee: 5, status: "SCHEDULED", paymentStatus: "UNPAID", statusHistory: [], createdAt: new Date("2026-01-05T00:00:00.000Z"), updatedAt: new Date("2026-01-05T00:00:00.000Z") },
    { _id: new ObjectId(), requestNumber: "DASH-B1", customerId: "cust-b", customerName: "Bob", customerPhone: "2", items: [{ categoryId: new ObjectId(), categoryName: "Plastic", pricePerKg: 10, estimatedWeight: 1, actualWeight: 99, processingStatus: "PENDING" }], pickup: { address: "B", areaId: new ObjectId(), areaName: "South", preferredDate: "2026-01-03", preferredTimeSlot: "Morning" }, estimatedFee: 10, finalFee: 990, status: "COMPLETED", paymentStatus: "PAID", statusHistory: [], createdAt: now, updatedAt: now },
  ]);

  await collections.payments.insertMany([
    { _id: new ObjectId(), requestId: new ObjectId(), customerId: "cust-a", requestNumber: "DASH-A1", transactionId: "tx-a1", gatewayTransactionId: "pi_a1", amountMinor: 2000, amount: 20, currency: "bdt", status: "PAID", gatewayOutcome: "VERIFIED", paidAt: now, createdAt: now, updatedAt: now },
    { _id: new ObjectId(), requestId: new ObjectId(), customerId: "cust-a", requestNumber: "DASH-A2", transactionId: "tx-a2", gatewayTransactionId: "pi_a2", amountMinor: 1500, amount: 15, currency: "bdt", status: "PENDING", gatewayOutcome: "PENDING", createdAt: now, updatedAt: now },
    { _id: new ObjectId(), requestId: new ObjectId(), customerId: "cust-b", requestNumber: "DASH-B1", transactionId: "tx-b1", gatewayTransactionId: "pi_b1", amountMinor: 99000, amount: 990, currency: "bdt", status: "PAID", gatewayOutcome: "VERIFIED", paidAt: now, createdAt: now, updatedAt: now },
  ]);

  const resA = await fetch(`${base}/api/dashboard/customer`, { headers: { Authorization: `Bearer ${await sign("cust-a")}` } });
  assert.equal(resA.status, 200);
  const a = await resA.json();
  assert.deepEqual(a.totals, { totalRequests: 4, requested: 1, scheduled: 1, completed: 1, collectedKg: 5, totalPaid: 20 });
  assert.equal(a.recentRequests.length, 4);
  assert.ok(a.recentRequests.every((r) => String(r.requestNumber).startsWith("DASH-A")));
  assert.equal(a.reminders.length, 1);
  assert.equal(a.reminders[0].requestNumber, "DASH-A2");
  assert.deepEqual(a.statusOverview.find((s) => s.status === "COMPLETED"), { status: "COMPLETED", count: 1 });

  const resB = await fetch(`${base}/api/dashboard/customer`, { headers: { Authorization: `Bearer ${await sign("cust-b")}` } });
  const b = await resB.json();
  assert.deepEqual(b.totals, { totalRequests: 1, requested: 0, scheduled: 0, completed: 1, collectedKg: 99, totalPaid: 990 });
  assert.ok(b.recentRequests.every((r) => r.requestNumber === "DASH-B1"));
});
