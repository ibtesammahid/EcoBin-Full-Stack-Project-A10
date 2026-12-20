import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "node:http";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { ObjectId } from "mongodb";
import { app } from "../src/app.ts";
import { checkout } from "../src/payments/checkout.ts";
import { connectDatabase } from "../src/db.ts";

// Repeatable end-to-end flow on an isolated replica-set DB (no production data).
// Covers: catalog -> multi-item request -> approval -> schedule -> collection ->
// fee -> payment -> recycling -> completion, plus notifications/dashboards/history/totals
// and the required negative/edge cases (permissions, tampering, races, retries, etc.).
test("end-to-end catalog to completion with permissions and edge cases", {
  skip: !process.env.PAYMENT_TEST_MONGODB_URI,
}, async (t) => {
  const pair = await generateKeyPair("EdDSA");
  const jwk = await exportJWK(pair.publicKey);
  const keys = createServer((_req, res) =>
    res.writeHead(200, { "Content-Type": "application/json" })
      .end(JSON.stringify({ keys: [{ ...jwk, kid: "e2e", alg: "EdDSA" }] })),
  );
  keys.listen(0, "127.0.0.1");
  await once(keys, "listening");
  const issuer = "http://127.0.0.1:" + keys.address().port;
  Object.assign(process.env, {
    MONGODB_URI: process.env.PAYMENT_TEST_MONGODB_URI,
    NODE_ENV: "test",
    MONGODB_DB_DEV: "e2e_" + randomUUID().replaceAll("-", ""),
    BETTER_AUTH_URL: issuer,
    JWT_AUDIENCE: "ecobin-api",
    CLIENT_URL: "http://localhost:3000",
    CLOUDINARY_CLOUD_NAME: "e2e-cloud",
  });

  const { db, client, collections } = await connectDatabase();
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}/api`;

  // Sandbox payment gateway (no real charges / no production data).
  const sessions = new Map();
  const attempts = new Map();
  t.mock.method(checkout, "gateway", () => ({
    async create(fields, { idempotencyKey }) {
      if (!attempts.has(idempotencyKey)) {
        const id = "cs_e2e_" + (sessions.size + 1);
        sessions.set(id, {
          id,
          metadata: fields.metadata,
          amount_total: fields.line_items[0].price_data.unit_amount,
          currency: "bdt",
          mode: "payment",
          livemode: false,
          status: "open",
          payment_status: "unpaid",
          payment_intent: null,
          url: "https://checkout.stripe.com/test/" + id,
        });
        attempts.set(idempotencyKey, id);
      }
      return structuredClone(sessions.get(attempts.get(idempotencyKey)));
    },
    async retrieve(id) {
      if (!sessions.has(id)) throw Error("unknown session");
      return structuredClone(sessions.get(id));
    },
    async expire(id) {
      const s = sessions.get(id);
      if (s.status === "open") s.status = "expired";
      return s;
    },
  }));

  const sign = (id) =>
    new SignJWT({}).setProtectedHeader({ kid: "e2e", alg: "EdDSA" })
      .setSubject(id).setIssuer(issuer).setAudience("ecobin-api").setExpirationTime("10m").sign(pair.privateKey);

  const tokens = {};
  const ids = { admin: "admin-1", custA: "cust-a", custB: "cust-b", opA: "op-a", opB: "op-b" };
  for (const [key, id] of Object.entries(ids)) {
    const role = key === "admin" ? "ADMIN" : key.startsWith("cust") ? "CUSTOMER" : "OPERATOR";
    await db.collection("user").insertOne({ _id: id, role, isActive: true, name: id, email: `${id}@example.test`, phone: "0100000000" });
    tokens[key] = await sign(id);
  }

  const call = async (path, { method = "GET", body, user, token } = {}) => {
    const auth = token ?? (user ? tokens[user] : undefined);
    const res = await fetch(base + path, {
      method,
      headers: { "Content-Type": "application/json", ...(auth ? { Authorization: `Bearer ${auth}` } : {}) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch { json = text; }
    return { status: res.status, body: json };
  };

  function markPaid(sessionId) {
    const s = sessions.get(sessionId);
    const id = "pi_" + s.id;
    s.payment_status = "paid";
    s.status = "complete";
    s.payment_intent = {
      id,
      status: "succeeded",
      amount: s.amount_total,
      amount_received: s.amount_total,
      currency: "bdt",
      livemode: false,
      metadata: { ...s.metadata },
      latest_charge: { status: "succeeded", payment_intent: id, amount: s.amount_total, currency: "bdt", payment_method_details: { type: "card" }, created: Math.floor(Date.now() / 1000) },
    };
    return s;
  }

  try {
    // --- Catalog fixtures (isolated) ---
    const areaActive = { _id: new ObjectId(), name: "E2E North", city: "Dhaka", isActive: true };
    const areaInactive = { _id: new ObjectId(), name: "E2E Old", city: "Dhaka", isActive: false };
    await collections.areas.insertMany([areaActive, areaInactive]);
    const catA = { _id: new ObjectId(), name: "E2E Plastic", pricePerKg: 20, isActive: true };
    const catB = { _id: new ObjectId(), name: "E2E Paper", pricePerKg: 10, isActive: true };
    const catInactive = { _id: new ObjectId(), name: "E2E Banned", pricePerKg: 99, isActive: false };
    await collections.categories.insertMany([catA, catB, catInactive]);
    const center = { _id: new ObjectId(), name: "E2E Center", address: "1 Road", isActive: true, acceptedCategories: [] };
    const centerInactive = { _id: new ObjectId(), name: "E2E Closed", address: "2 Road", isActive: false, acceptedCategories: [] };
    await collections.recyclingCenters.insertMany([center, centerInactive]);

    // Catalog visibility: public sees active only
    const publicAreas = await call("/areas");
    assert.equal(publicAreas.status, 200);
    const areaNames = (publicAreas.body.areas ?? []).map((a) => a.name);
    assert.ok(areaNames.includes("E2E North"));
    assert.ok(!areaNames.includes("E2E Old"));

    // --- Missing JWT / role tampering / cross-role guards ---
    assert.equal((await call("/pickup-requests", { method: "POST", body: {} })).status, 401);
    assert.equal((await call("/dashboard/admin", { user: "custA" })).status, 403);
    assert.equal((await call("/dashboard/operator", { user: "custA" })).status, 403);
    assert.equal((await call("/dashboard/customer", { user: "admin" })).status, 403);
    assert.equal((await call("/admin/requests", { user: "custA" })).status, 403);
    assert.equal((await call("/operator/requests", { user: "custA" })).status, 403);
    // Tampered/invalid token
    assert.equal((await call("/dashboard/admin", { token: "Bearer nope" })).status, 401);
    assert.equal((await call("/dashboard/admin", { token: tokens.admin + "tampered" })).status, 401);

    // Inactive account cannot act
    await db.collection("user").updateOne({ _id: ids.custB }, { $set: { isActive: false } });
    assert.equal((await call("/dashboard/customer", { user: "custB" })).status, 403);
    await db.collection("user").updateOne({ _id: ids.custB }, { $set: { isActive: true } });

    // --- Multi-item request (Customer A) ---
    const preferredDate = "2099-12-01";
    const pickupBody = {
      submissionId: randomUUID(),
      items: [
        { categoryId: String(catA._id), estimatedWeight: 3 },
        { categoryId: String(catB._id), estimatedWeight: 2 },
      ],
      pickup: { areaId: String(areaActive._id), address: "12 E2E Road", preferredDate, preferredTimeSlot: "Morning" },
    };
    const created = await call("/pickup-requests", { method: "POST", body: pickupBody, user: "custA" });
    assert.equal(created.status, 201);
    const requestId = created.body.requestId;
    assert.ok(requestId);
    assert.equal(created.body.estimatedFee, 80); // 3*20 + 2*10

    // Refresh/idempotent submission: same submissionId returns same request
    const createdAgain = await call("/pickup-requests", { method: "POST", body: pickupBody, user: "custA" });
    assert.equal(createdAgain.status, 201);
    assert.equal(createdAgain.body.requestId, requestId);
    assert.equal(await collections.collectionRequests.countDocuments({ _id: new ObjectId(requestId) }), 1);

    // Inactive catalog/area rejected for new request
    const badArea = await call("/pickup-requests", { method: "POST", body: { ...pickupBody, submissionId: randomUUID(), pickup: { ...pickupBody.pickup, areaId: String(areaInactive._id) } }, user: "custA" });
    assert.ok(badArea.status >= 400);
    const badCat = await call("/pickup-requests", { method: "POST", body: { ...pickupBody, submissionId: randomUUID(), items: [{ categoryId: String(catInactive._id), estimatedWeight: 1 }] }, user: "custA" });
    assert.ok(badCat.status >= 400);

    // Cross-user access: Customer B cannot read/cancel Customer A's request
    assert.equal((await call(`/requests/my/${requestId}`, { user: "custB" })).status, 404);
    assert.equal((await call(`/requests/my/${requestId}/cancel`, { method: "PATCH", user: "custB" })).status, 404);

    // Customer dashboard/history show own request; totals independent
    const custADash = await call("/dashboard/customer", { user: "custA" });
    assert.equal(custADash.status, 200);
    assert.equal(custADash.body.totals.totalRequests >= 1, true);
    assert.ok(custADash.body.recentRequests.some((r) => r.requestNumber === created.body.requestNumber));
    const custBDash = await call("/dashboard/customer", { user: "custB" });
    assert.equal(custBDash.status, 200);
    assert.ok(!custBDash.body.recentRequests.some((r) => r.requestNumber === created.body.requestNumber));

    // --- Admin approval (assign to opA) ---
    await db.collection("user").insertOne({ _id: "op-off", role: "OPERATOR", isActive: false, name: "Off" });
    const offRes = await call(`/admin/requests/${requestId}`, { method: "PATCH", body: { action: "approve", operatorId: "op-off" }, user: "admin" });
    assert.equal(offRes.status, 422);

    const approved = await call(`/admin/requests/${requestId}`, { method: "PATCH", body: { action: "approve", operatorId: ids.opA }, user: "admin" });
    assert.equal(approved.status, 200);
    assert.equal(approved.body.status, "APPROVED");
    assert.equal(approved.body.operatorId, ids.opA);
    // frozen estimated prices snapshot
    const savedAfterApprove = await collections.collectionRequests.findOne({ _id: new ObjectId(requestId) });
    assert.deepEqual(savedAfterApprove.items.map((i) => i.pricePerKg).sort((a, b) => a - b), [10, 20]);
    assert.equal(savedAfterApprove.estimatedFee, 80);

    // Operator A sees it; Operator B does not (scoped access)
    const opAList = await call("/operator/requests", { user: "opA" });
    assert.ok((opAList.body.requests ?? []).some((r) => r._id === requestId));
    const opBList = await call("/operator/requests", { user: "opB" });
    assert.ok(!(opBList.body.requests ?? []).some((r) => r._id === requestId));
    assert.equal((await call(`/collection-requests/${requestId}`, { user: "opB" })).status, 404);

    // --- Reassignment (opA -> opB) clears schedule and transfers access/notifications ---
    const scheduled = await call(`/operator/requests/${requestId}/schedule`, { method: "PATCH", body: { confirmedDate: preferredDate, timeSlot: "Morning" }, user: "opA" });
    assert.equal(scheduled.status, 200);
    assert.equal(scheduled.body.status, "SCHEDULED");
    // wrong operator cannot schedule someone else's
    assert.equal((await call(`/operator/requests/${requestId}/schedule`, { method: "PATCH", body: { confirmedDate: preferredDate, timeSlot: "Afternoon" }, user: "opB" })).status, 404);

    const reassigned = await call(`/admin/requests/${requestId}`, { method: "PATCH", body: { action: "reassign", operatorId: ids.opB }, user: "admin" });
    assert.equal(reassigned.status, 200);
    assert.equal(reassigned.body.status, "APPROVED"); // schedule cleared
    assert.equal(reassigned.body.operatorId, ids.opB);
    assert.equal(reassigned.body.schedule, undefined);
    // opA lost access, opB gained
    assert.equal((await call(`/collection-requests/${requestId}`, { user: "opA" })).status, 404);
    assert.equal((await call(`/collection-requests/${requestId}`, { user: "opB" })).status, 200);

    // opB schedules
    const scheduled2 = await call(`/operator/requests/${requestId}/schedule`, { method: "PATCH", body: { confirmedDate: preferredDate, timeSlot: "Afternoon" }, user: "opB" });
    assert.equal(scheduled2.status, 200);
    assert.equal(scheduled2.body.status, "SCHEDULED");


    // --- Collection: invalid weights rejected, then valid collect with proof ---
    // invalid: zero weight
    const badWeight = await call(`/operator/requests/${requestId}/collect`, { method: "PATCH", body: { items: [
      { categoryId: String(savedAfterApprove.items.find(i=>i.categoryName==='E2E Plastic').categoryId), actualWeight: 0 },
      { categoryId: String(savedAfterApprove.items.find(i=>i.categoryName==='E2E Paper').categoryId), actualWeight: 1 },
    ], proofImage: "https://res.cloudinary.com/e2e-cloud/image/upload/v1/p.jpg" }, user: "opB" });
    assert.equal(badWeight.status, 400);
    // invalid: missing item
    const badItems = await call(`/operator/requests/${requestId}/collect`, { method: "PATCH", body: { items: [
      { categoryId: String(savedAfterApprove.items.find(i=>i.categoryName==='E2E Plastic').categoryId), actualWeight: 1 },
    ], proofImage: "https://res.cloudinary.com/e2e-cloud/image/upload/v1/p.jpg" }, user: "opB" });
    assert.equal(badItems.status, 400);
    // invalid proof host
    const badProof = await call(`/operator/requests/${requestId}/collect`, { method: "PATCH", body: { items: [
      { categoryId: String(savedAfterApprove.items.find(i=>i.categoryName==='E2E Plastic').categoryId), actualWeight: 2.5 },
      { categoryId: String(savedAfterApprove.items.find(i=>i.categoryName==='E2E Paper').categoryId), actualWeight: 1.5 },
    ], proofImage: "https://example.test/x.jpg" }, user: "opB" });
    assert.equal(badProof.status, 400);

    const collectBody = { items: [
      { categoryId: String(savedAfterApprove.items.find(i=>i.categoryName==='E2E Plastic').categoryId), actualWeight: 2.5 },
      { categoryId: String(savedAfterApprove.items.find(i=>i.categoryName==='E2E Paper').categoryId), actualWeight: 1.5 },
    ], proofImage: "https://res.cloudinary.com/e2e-cloud/image/upload/v1/proof.jpg", notes: "weighed" };
    // wrong operator cannot collect
    assert.equal((await call(`/operator/requests/${requestId}/collect`, { method: "PATCH", body: collectBody, user: "opA" })).status, 404);
    const collected = await call(`/operator/requests/${requestId}/collect`, { method: "PATCH", body: collectBody, user: "opB" });
    assert.equal(collected.status, 200);
    assert.equal(collected.body.status, "COLLECTED");

    // cancellation invalid after collection
    assert.equal((await call(`/requests/my/${requestId}/cancel`, { method: "PATCH", user: "custA" })).status, 409);

    // --- Fee confirmation (server-calculated, frozen prices) ---
    assert.equal((await call(`/operator/requests/${requestId}/confirm-fee`, { method: "PATCH", body: { finalFee: 1 }, user: "opB" })).status, 400);
    const confirmed = await call(`/operator/requests/${requestId}/confirm-fee`, { method: "PATCH", body: {}, user: "opB" });
    assert.equal(confirmed.status, 200);
    assert.equal(confirmed.body.status, "AWAITING_PAYMENT");
    assert.equal(confirmed.body.finalFee, 65); // 2.5*20 + 1.5*10
    const afterFee = await collections.collectionRequests.findOne({ _id: new ObjectId(requestId) });
    assert.deepEqual(afterFee.items.map((i) => i.pricePerKg).sort((a,b)=>a-b), [10,20]);

    // --- Payment (sandbox) + duplicate callback + failed/cancelled retry ---
    assert.equal((await call("/payments/initiate", { method: "POST", body: { requestId }, user: "custB" })).status, 404);
    const init1 = await call("/payments/initiate", { method: "POST", body: { requestId }, user: "custA" });
    assert.equal(init1.status, 200);
    const attempt1 = init1.body.attemptId;
    const session1 = sessions.get(attempts.get(attempt1));
    assert.ok(session1);

    // Cancel then retry creates a new attempt
    const cancelledPay = await call("/payments/cancel", { method: "POST", body: { requestId, attemptId: attempt1 }, user: "custA" });
    assert.equal(cancelledPay.status, 200);
    const init2 = await call("/payments/initiate", { method: "POST", body: { requestId }, user: "custA" });
    assert.equal(init2.status, 200);
    assert.notEqual(init2.body.attemptId, attempt1);

    // Simulate failed attempt on session2, then retry
    const session2 = sessions.get(attempts.get(init2.body.attemptId));
    session2.payment_intent = { id: "pi_fail_e2e", livemode: false, status: "requires_payment_method", last_payment_error: { code: "card_declined" }, metadata: session2.metadata, amount: session2.amount_total, amount_received: 0, currency: "bdt" };
    await checkout.sweep({}, 10);
    const failedStatus = await call(`/payments/${init2.body.payment.id}`, { user: "custA" });
    assert.equal(failedStatus.body.payment.status, "FAILED");

    // retry after failure
    const init3 = await call("/payments/initiate", { method: "POST", body: { requestId }, user: "custA" });
    assert.equal(init3.status, 200);
    const session3 = sessions.get(attempts.get(init3.body.attemptId));
    markPaid(session3.id);

    // duplicate callback/verification (and stale attempt cancel) should not double-apply
    const [v1, v2] = await Promise.all([
      call("/payments/verify", { method: "POST", body: { sessionId: session3.id }, user: "custA" }),
      call("/payments/verify", { method: "POST", body: { sessionId: session3.id }, user: "custA" }),
    ]);
    await call("/payments/cancel", { method: "POST", body: { requestId, attemptId: attempt1 }, user: "custA" });
    assert.equal(v1.status, 200);
    assert.equal(v2.status, 200);
    assert.equal(v1.body.payment.status, "PAID");
    assert.equal(v2.body.payment.status, "PAID");
    const paidCount = await collections.payments.countDocuments({ requestId: new ObjectId(requestId), status: "PAID" });
    assert.equal(paidCount, 1);

    const paidReq = await call(`/requests/my/${requestId}`, { user: "custA" });
    assert.equal(paidReq.body.paymentStatus, "PAID");
    assert.equal(paidReq.body.status, "PAID");

    // --- Recycling: unpaid processing blocked (separate collected-but-unpaid request) ---
    const unpaidReq = await collections.collectionRequests.insertOne({
      _id: new ObjectId(), requestNumber: "E2E-UNPAID", customerId: ids.custA, customerName: "cust-a", customerPhone: "0", operatorId: ids.opB,
      items: [{ categoryId: catA._id, categoryName: "E2E Plastic", pricePerKg: 20, estimatedWeight: 1, actualWeight: 1, processingStatus: "PENDING" }],
      pickup: { address: "x", areaId: areaActive._id, areaName: "E2E North", preferredDate, preferredTimeSlot: "Morning" },
      schedule: { confirmedDate: preferredDate, timeSlot: "Morning" }, collection: { collectedAt: new Date() },
      estimatedFee: 20, finalFee: 20, status: "AWAITING_PAYMENT", paymentStatus: "UNPAID", statusHistory: [], createdAt: new Date(), updatedAt: new Date(),
    });
    const unpaidSort = await call(`/operator/requests/${String(unpaidReq.insertedId)}/recycling/${String(catA._id)}`, { method: "PATCH", body: { recyclableWeight: 1, nonRecyclableWeight: 0 }, user: "opB" });
    assert.equal(unpaidSort.status, 409);

    // --- Recycling on paid request: invalid weights, inactive center, then valid ---
    const plasticId = String(savedAfterApprove.items.find(i=>i.categoryName==='E2E Plastic').categoryId);
    const paperId = String(savedAfterApprove.items.find(i=>i.categoryName==='E2E Paper').categoryId);
    assert.equal((await call(`/operator/requests/${requestId}/recycling/${plasticId}`, { method: "PATCH", body: { recyclableWeight: 1, nonRecyclableWeight: 1 }, user: "opB" })).status, 400);
    assert.equal((await call(`/operator/requests/${requestId}/recycling/${plasticId}`, { method: "PATCH", body: { recyclableWeight: -1, nonRecyclableWeight: 3.5 }, user: "opB" })).status, 400);
    assert.equal((await call(`/operator/requests/${requestId}/recycling/${plasticId}`, { method: "PATCH", body: { recyclableWeight: 2, nonRecyclableWeight: 0.5, recyclingCenterId: String(centerInactive._id) }, user: "opB" })).status, 400);

    const sort1 = await call(`/operator/requests/${requestId}/recycling/${plasticId}`, { method: "PATCH", body: { recyclableWeight: 2, nonRecyclableWeight: 0.5, recyclingCenterId: String(center._id), notes: "ok" }, user: "opB" });
    assert.equal(sort1.status, 200);
    // partial completion blocked
    assert.equal((await call(`/operator/requests/${requestId}/complete`, { method: "PATCH", body: {}, user: "opB" })).status, 409);
    const sort2 = await call(`/operator/requests/${requestId}/recycling/${paperId}`, { method: "PATCH", body: { recyclableWeight: 1, nonRecyclableWeight: 0.5, recyclingCenterId: String(center._id) }, user: "opB" });
    assert.equal(sort2.status, 200);
    const completedRes = await call(`/operator/requests/${requestId}/complete`, { method: "PATCH", body: {}, user: "opB" });
    assert.equal(completedRes.status, 200);
    assert.equal(completedRes.body.status, "COMPLETED");

    // --- Notifications, history, dashboards, totals ---
    const finalReq = await call(`/requests/my/${requestId}`, { user: "custA" });
    assert.equal(finalReq.status, 200);
    assert.equal(finalReq.body.status, "COMPLETED");
    assert.equal(finalReq.body.paymentStatus, "PAID");
    assert.equal(finalReq.body.finalFee, 65);
    assert.ok(Array.isArray(finalReq.body.statusHistory));
    assert.ok(finalReq.body.statusHistory.length >= 5);

    const custNotifs = await collections.notifications.find({ userId: ids.custA, requestId: new ObjectId(requestId) }).toArray();
    const titles = custNotifs.map((n) => n.title);
    assert.ok(titles.some((t) => /approved/i.test(t)));
    assert.ok(titles.some((t) => /completed|payment/i.test(t)));

    const adminDash = await call("/dashboard/admin", { user: "admin" });
    assert.equal(adminDash.status, 200);
    assert.equal(adminDash.body.totals.completed >= 1, true);
    assert.equal(adminDash.body.totals.verifiedRevenue >= 65, true);
    const adminAnalytics = await call("/dashboard/admin/analytics", { user: "admin" });
    assert.equal(adminAnalytics.status, 200);

    const opDash = await call("/dashboard/operator", { user: "opB" });
    assert.equal(opDash.status, 200);
    assert.equal(opDash.body.totals.completed >= 1, true);

    const custDashAfter = await call("/dashboard/customer", { user: "custA" });
    assert.equal(custDashAfter.status, 200);
    assert.equal(custDashAfter.body.totals.completed >= 1, true);
    assert.equal(custDashAfter.body.totals.totalPaid >= 65, true);

    const payHistory = await call("/payments/my?status=PAID", { user: "custA" });
    assert.equal(payHistory.status, 200);
    assert.ok((payHistory.body.payments ?? []).some((p) => p.status === "PAID" && p.requestId === requestId));

    // --- Rejection reason path (separate request) ---
    const rejCreated = await call("/pickup-requests", { method: "POST", body: { ...pickupBody, submissionId: randomUUID() }, user: "custA" });
    assert.equal(rejCreated.status, 201);
    const rejId = rejCreated.body.requestId;
    const noReason = await call(`/admin/requests/${rejId}`, { method: "PATCH", body: { action: "reject" }, user: "admin" });
    assert.equal(noReason.status, 400);
    const rejected = await call(`/admin/requests/${rejId}`, { method: "PATCH", body: { action: "reject", reason: "Outside service area" }, user: "admin" });
    assert.equal(rejected.status, 200);
    assert.equal(rejected.body.status, "REJECTED");
    assert.equal(rejected.body.rejectionReason, "Outside service area");

    // --- Cancellation race (separate scheduled request) ---
    const raceCreated = await call("/pickup-requests", { method: "POST", body: { ...pickupBody, submissionId: randomUUID() }, user: "custA" });
    const raceId = raceCreated.body.requestId;
    await call(`/admin/requests/${raceId}`, { method: "PATCH", body: { action: "approve", operatorId: ids.opB }, user: "admin" });
    await call(`/operator/requests/${raceId}/schedule`, { method: "PATCH", body: { confirmedDate: preferredDate, timeSlot: "Morning" }, user: "opB" });
    const raceCollectBody = { items: [
      { categoryId: String(savedAfterApprove.items.find(i=>i.categoryName==='E2E Plastic').categoryId), actualWeight: 1 },
      { categoryId: String(savedAfterApprove.items.find(i=>i.categoryName==='E2E Paper').categoryId), actualWeight: 1 },
    ], proofImage: "https://res.cloudinary.com/e2e-cloud/image/upload/v1/proof2.jpg" };
    const [cancelRes, collectRes] = await Promise.all([
      call(`/requests/my/${raceId}/cancel`, { method: "PATCH", user: "custA" }),
      call(`/operator/requests/${raceId}/collect`, { method: "PATCH", body: raceCollectBody, user: "opB" }),
    ]);
    assert.deepEqual([cancelRes.status, collectRes.status].sort(), [200, 409]);
    const raceFinal = await collections.collectionRequests.findOne({ _id: new ObjectId(raceId) });
    assert.ok(["CANCELLED", "COLLECTED"].includes(raceFinal.status));
    assert.equal(raceFinal.statusHistory.filter((h) => ["CANCELLED", "COLLECTED"].includes(h.status)).length, 1);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await new Promise((resolve) => keys.close(resolve));
    await db.dropDatabase();
    await client.close();
  }
});
