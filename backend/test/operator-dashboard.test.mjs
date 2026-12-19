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
  keys = createServer((_req, res) => res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ keys: [{ ...jwk, kid: "opdash", alg: "EdDSA" }] })));
  keys.listen(0, "127.0.0.1");
  await once(keys, "listening");
  const issuer = "http://127.0.0.1:" + keys.address().port;
  Object.assign(process.env, {
    MONGODB_URI: process.env.PAYMENT_TEST_MONGODB_URI || "mongodb://127.0.0.1:27017",
    NODE_ENV: "test",
    MONGODB_DB_DEV: "opdash_" + randomUUID(),
    BETTER_AUTH_URL: issuer,
    JWT_AUDIENCE: "ecobin-api",
    CLIENT_URL: "http://localhost:3000",
  });
  sign = (id) => new SignJWT({}).setProtectedHeader({ kid: "opdash", alg: "EdDSA" }).setSubject(id).setIssuer(issuer).setAudience("ecobin-api").setExpirationTime("10m").sign(pair.privateKey);
  if (process.env.PAYMENT_TEST_MONGODB_URI) {
    const { db } = await connectDatabase();
    await db.collection("user").insertMany([
      { _id: "op-a", role: "OPERATOR", isActive: true, name: "Op A" },
      { _id: "op-b", role: "OPERATOR", isActive: true, name: "Op B" },
      { _id: "cust-1", role: "CUSTOMER", isActive: true, name: "Cust" },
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

test("operator dashboard requires JWT operator role", { skip: !process.env.PAYMENT_TEST_MONGODB_URI }, async () => {
  const anon = await fetch(`${base}/api/dashboard/operator`);
  assert.equal(anon.status, 401);
  const customer = await fetch(`${base}/api/dashboard/operator`, { headers: { Authorization: `Bearer ${await sign("cust-1")}` } });
  assert.equal(customer.status, 403);
});

test("operator dashboard is scoped per operator and handles empty data and reassignment", { skip: !process.env.PAYMENT_TEST_MONGODB_URI }, async () => {
  const { collections } = await connectDatabase();
  const now = new Date("2026-02-01T00:00:00.000Z");
  await collections.collectionRequests.deleteMany({ requestNumber: /^OPD-/ });

  // Empty state for operator B before assignment.
  const emptyRes = await fetch(`${base}/api/dashboard/operator`, { headers: { Authorization: `Bearer ${await sign("op-b")}` } });
  assert.equal(emptyRes.status, 200);
  const empty = await emptyRes.json();
  assert.deepEqual(empty.totals, { assignedTotal: 0, newApproved: 0, scheduled: 0, collectedCount: 0, completed: 0 });
  assert.deepEqual(empty.collectionsOverTime, []);
  assert.deepEqual(empty.categoryShare, []);
  assert.deepEqual(empty.weightTrend, []);
  assert.deepEqual(empty.upcomingPickups, []);
  assert.deepEqual(empty.newAssignments, []);
  assert.deepEqual(empty.pendingRecycling, []);

  const reqId = new ObjectId();
  await collections.collectionRequests.insertMany([
    {
      _id: reqId,
      requestNumber: "OPD-A1",
      customerId: "cust-1",
      customerName: "Cust",
      customerPhone: "1",
      operatorId: "op-a",
      items: [
        { categoryId: new ObjectId(), categoryName: "Plastic", pricePerKg: 10, estimatedWeight: 1, actualWeight: 2, processingStatus: "PENDING" },
        { categoryId: new ObjectId(), categoryName: "Paper", pricePerKg: 5, estimatedWeight: 1, actualWeight: 1.5, processingStatus: "PROCESSED" },
      ],
      pickup: { address: "12 Road", areaId: new ObjectId(), areaName: "North", preferredDate: "2026-02-02", preferredTimeSlot: "Morning" },
      schedule: { confirmedDate: "2026-02-02", timeSlot: "Morning" },
      collection: { collectedAt: now },
      estimatedFee: 10,
      finalFee: 27.5,
      status: "PAID",
      paymentStatus: "PAID",
      verifiedTransactionId: "pi_opd1",
      statusHistory: [],
      createdAt: now,
      updatedAt: now,
      paidAt: now,
    },
    {
      _id: new ObjectId(),
      requestNumber: "OPD-A2",
      customerId: "cust-1",
      customerName: "Cust",
      customerPhone: "1",
      operatorId: "op-a",
      items: [{ categoryId: new ObjectId(), categoryName: "Plastic", pricePerKg: 10, estimatedWeight: 1, actualWeight: 1, processingStatus: "PROCESSED" }],
      pickup: { address: "99 Road", areaId: new ObjectId(), areaName: "South", preferredDate: "2026-02-03", preferredTimeSlot: "Evening" },
      schedule: { confirmedDate: "2026-02-03", timeSlot: "Evening" },
      collection: { collectedAt: new Date("2026-02-03T00:00:00.000Z") },
      estimatedFee: 10,
      finalFee: 10,
      status: "COMPLETED",
      paymentStatus: "PAID",
      verifiedTransactionId: "pi_opd2",
      statusHistory: [],
      createdAt: now,
      updatedAt: now,
      paidAt: now,
      completedAt: now,
    },
    {
      _id: new ObjectId(),
      requestNumber: "OPD-A3",
      customerId: "cust-1",
      customerName: "Cust",
      customerPhone: "1",
      operatorId: "op-a",
      items: [{ categoryId: new ObjectId(), categoryName: "Glass", pricePerKg: 8, estimatedWeight: 2, processingStatus: "PENDING" }],
      pickup: { address: "77 Road", areaId: new ObjectId(), areaName: "East", preferredDate: "2026-02-04", preferredTimeSlot: "Afternoon" },
      estimatedFee: 16,
      status: "APPROVED",
      paymentStatus: "UNPAID",
      statusHistory: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      _id: new ObjectId(),
      requestNumber: "OPD-B-OTHER",
      customerId: "cust-1",
      customerName: "Cust",
      customerPhone: "1",
      operatorId: "op-b",
      items: [{ categoryId: new ObjectId(), categoryName: "Metal", pricePerKg: 30, estimatedWeight: 1, actualWeight: 10, processingStatus: "PROCESSED" }],
      pickup: { address: "1 Road", areaId: new ObjectId(), areaName: "West", preferredDate: "2026-02-02", preferredTimeSlot: "Morning" },
      collection: { collectedAt: now },
      estimatedFee: 30,
      finalFee: 300,
      status: "COMPLETED",
      paymentStatus: "PAID",
      verifiedTransactionId: "pi_opd_b",
      statusHistory: [],
      createdAt: now,
      updatedAt: now,
      paidAt: now,
      completedAt: now,
    },
  ]);

  const resA = await fetch(`${base}/api/dashboard/operator`, { headers: { Authorization: `Bearer ${await sign("op-a")}` } });
  assert.equal(resA.status, 200);
  const a = await resA.json();
  assert.deepEqual(a.totals, { assignedTotal: 3, newApproved: 1, scheduled: 0, collectedCount: 2, completed: 1 });
  assert.equal(a.newAssignments.length, 1);
  assert.equal(a.newAssignments[0].requestNumber, "OPD-A3");
  assert.equal(a.pendingRecycling.length, 1);
  assert.equal(a.pendingRecycling[0].requestNumber, "OPD-A1");
  assert.equal(a.pendingRecycling[0].pendingItems, 1);
  assert.deepEqual(a.categoryShare.find((c) => c.name === "Plastic"), { name: "Plastic", kg: 3 });
  assert.ok(a.collectionsOverTime.some((d) => d.count === 1));
  assert.ok(a.weightTrend.some((d) => d.kg === 3.5));

  // Reassign A3 to operator B.
  await collections.collectionRequests.updateOne({ requestNumber: "OPD-A3" }, { $set: { operatorId: "op-b", status: "SCHEDULED", schedule: { confirmedDate: "2026-02-05", timeSlot: "Morning" } } });

  const afterA = await (await fetch(`${base}/api/dashboard/operator`, { headers: { Authorization: `Bearer ${await sign("op-a")}` } })).json();
  const afterB = await (await fetch(`${base}/api/dashboard/operator`, { headers: { Authorization: `Bearer ${await sign("op-b")}` } })).json();
  assert.equal(afterA.totals.assignedTotal, 2);
  assert.equal(afterA.totals.newApproved, 0);
  assert.ok(afterA.newAssignments.every((r) => r.requestNumber !== "OPD-A3"));
  assert.equal(afterB.totals.assignedTotal, 2); // OPD-B-OTHER + reassigned OPD-A3
  assert.equal(afterB.totals.scheduled, 1);
  assert.equal(afterB.upcomingPickups[0].requestNumber, "OPD-A3");
  assert.ok(afterB.upcomingPickups.every((r) => r.requestNumber !== "OPD-A1"));
});
