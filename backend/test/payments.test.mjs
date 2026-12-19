import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "node:http";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { ObjectId } from "mongodb";
import { app } from "../src/app.ts";
import { checkout, minorUnits } from "../src/payments/checkout.ts";
import { connectDatabase } from "../src/db.ts";
import { seedRequest } from "./support/memory.mjs";

test("BDT fees must be positive and exactly representable in minor units", () => {
  assert.equal(minorUnits(81.27), 8127);
  for (const fee of [0, -1, NaN, Infinity, 12.345, "81", 1e9]) assert.throws(() => minorUnits(fee));
});

test("owner-scoped checkout and settlement on a replica set", {
  skip: !process.env.PAYMENT_TEST_MONGODB_URI,
}, async (t) => {
  const pair = await generateKeyPair("EdDSA");
  const jwk = await exportJWK(pair.publicKey);
  const keys = createServer((_req, res) =>
    res
      .writeHead(200, { "Content-Type": "application/json" })
      .end(JSON.stringify({ keys: [{ ...jwk, kid: "payment", alg: "EdDSA" }] })),
  );
  keys.listen(0, "127.0.0.1");
  await once(keys, "listening");
  const issuer = "http://127.0.0.1:" + keys.address().port;
  Object.assign(process.env, {
    MONGODB_URI: process.env.PAYMENT_TEST_MONGODB_URI,
    NODE_ENV: "test",
    MONGODB_DB_DEV: "pay_" + randomUUID(),
    BETTER_AUTH_URL: issuer,
    JWT_AUDIENCE: "payments",
    CLIENT_URL: "http://localhost:3000",
  });
  const {
    db,
    client,
    collections: { payments, collectionRequests, notifications },
  } = await connectDatabase();
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port + "/api";
  const sessions = new Map(),
    attempts = new Map();
  let interrupt = false;
  t.mock.method(checkout, "gateway", () => ({
    async create(fields, { idempotencyKey }) {
      assert.deepEqual(fields.allowed_payment_method_types, ["card"]);
      assert.equal(fields.metadata.attemptId, idempotencyKey);
      assert.deepEqual(fields.metadata, fields.payment_intent_data.metadata);
      assert.ok(fields.success_url.endsWith("?session_id={CHECKOUT_SESSION_ID}"));
      if (!attempts.has(idempotencyKey)) {
        const id = "cs_test_" + (sessions.size + 1);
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
      if (interrupt) {
        interrupt = false;
        throw Error("lost gateway response");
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
  const tokens = {};
  try {
    for (const [id, role] of [
      ["alice", "CUSTOMER"],
      ["bob", "CUSTOMER"],
      ["op", "OPERATOR"],
    ]) {
      await db.collection("user").insertOne({ _id: id, role, isActive: true });
      tokens[id] = await new SignJWT({})
        .setProtectedHeader({ kid: "payment", alg: "EdDSA" })
        .setSubject(id)
        .setIssuer(issuer)
        .setAudience("payments")
        .setExpirationTime("10m")
        .sign(pair.privateKey);
    }
    async function call(path, body, user = "alice") {
      const response = await fetch(origin + path, {
        method: body ? "POST" : "GET",
        headers: {
          "Content-Type": "application/json",
          ...(tokens[user] && { Authorization: "Bearer " + tokens[user] }),
        },
        ...(body && { body: JSON.stringify(body) }),
      });
      return { status: response.status, ...(await response.json()) };
    }
    async function request() {
      const id = new ObjectId();
      await collectionRequests.insertOne(
        seedRequest({
          _id: id,
          requestNumber: "PAY-" + id,
          customerId: "alice",
          operatorId: "op",
          status: "AWAITING_PAYMENT",
          paymentStatus: "UNPAID",
          finalFee: 81.27,
        }),
      );
      return id.toHexString();
    }
    const initiate = (id) => call("/payments/initiate", { requestId: id });
    const verify = (s) => call("/payments/verify", { sessionId: s.id });
    function markPaid(s) {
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
        latest_charge: {
          status: "succeeded",
          payment_intent: id,
          amount: s.amount_total,
          currency: "bdt",
          payment_method_details: { type: "card" },
          created: Math.floor(Date.now() / 1000),
        },
      };
    }
    const id = await request();
    assert.equal((await call("/payments/my", undefined, "guest")).status, 401);
    assert.equal((await call("/payments/my", undefined, "op")).status, 403);
    assert.equal((await call("/payments/initiate", { requestId: id }, "bob")).status, 404);
    assert.equal((await call("/payments/initiate", { requestId: id, amount: 1 })).status, 400);
    assert.equal((await call("/payments/verify", { sessionId: "invalid" })).status, 400);
    interrupt = true;
    assert.equal((await initiate(id)).status, 503);
    const starts = await Promise.all([initiate(id), initiate(id)]);
    assert.ok(starts.every((s) => s.status === 200));
    assert.equal(starts[0].url, starts[1].url);
    assert.equal(sessions.size, 1);
    const s = sessions.get(attempts.get(starts[0].attemptId));
    assert.equal((await call("/payments/verify", { sessionId: s.id }, "bob")).status, 404);
    assert.equal((await call("/payments/" + starts[0].payment.id, undefined, "bob")).status, 404);
    markPaid(s);
    for (const [obj, field, bad] of [
      [s, "amount_total", 100],
      [s, "currency", "usd"],
      [s.metadata, "requestId", id + "x"],
      [s.payment_intent, "amount_received", 99],
      [s.payment_intent, "currency", "eur"],
      [s.payment_intent.latest_charge, "payment_intent", "pi_other"],
    ]) {
      const good = obj[field];
      obj[field] = bad;
      assert.equal((await verify(s)).status, 409);
      obj[field] = good;
    }
    await collectionRequests.updateOne({ _id: new ObjectId(id) }, { $set: { finalFee: 30 } });
    assert.equal((await verify(s)).status, 409);
    await collectionRequests.updateOne({ _id: new ObjectId(id) }, { $set: { finalFee: 81.27 } });
    assert.equal(await notifications.countDocuments({}), 0);
    // Customer closes Checkout. Visiting request details settles without the success redirect.
    const detail = await call("/requests/my/" + id);
    assert.equal(detail.verifiedTransactionId, s.payment_intent.id);
    assert.equal(detail.paymentStatus, "PAID");
    assert.equal(detail.status, "PAID");
    const replay = await Promise.all([
      verify(s),
      verify(s),
      call("/payments/cancel", { requestId: id, attemptId: s.metadata.attemptId }),
    ]);
    assert.ok(replay.every((r) => r.payment.status === "PAID"));
    assert.equal(await notifications.countDocuments({}), 2);
    assert.equal(await payments.countDocuments({ status: "PAID" }), 1);
    const history = await call("/payments/my?status=PAID&q=pi_&pageSize=1");
    assert.equal(history.totalPaid, 81.27);
    assert.equal(history.total, 1);
    assert.equal(history.payments[0].method, "card");

    const retryId = await request();
    const [first, parallel] = await Promise.all([initiate(retryId), initiate(retryId)]);
    assert.equal(first.status, 200);
    assert.equal(parallel.url, first.url);
    assert.equal(await payments.countDocuments({ requestId: new ObjectId(retryId) }), 1);
    assert.equal(
      (await call("/payments/cancel", { requestId: retryId, attemptId: first.attemptId }, "bob")).status,
      404,
    );
    const cancelled = await call("/payments/cancel", { requestId: retryId, attemptId: first.attemptId });
    assert.equal(cancelled.payment.status, "UNPAID");
    assert.equal(cancelled.payment.outcome, "CANCELLED");
    const second = await initiate(retryId);
    assert.notEqual(second.attemptId, first.attemptId);
    await call("/payments/cancel", { requestId: retryId, attemptId: first.attemptId });
    const declined = sessions.get(attempts.get(second.attemptId));
    assert.equal(declined.status, "open");
    declined.payment_intent = {
      id: "pi_failed",
      livemode: false,
      status: "requires_payment_method",
      last_payment_error: { code: "card_declined" },
      metadata: declined.metadata,
      amount: 8127,
      amount_received: 0,
      currency: "bdt",
    };
    await checkout.sweep({}, 10);
    assert.equal((await call("/payments/" + second.payment.id)).payment.status, "FAILED");
    const third = await initiate(retryId);
    sessions.get(attempts.get(third.attemptId)).status = "expired";
    assert.equal((await call("/payments/" + third.payment.id)).payment.outcome, "EXPIRED");
    const requestState = await collectionRequests.findOne({ _id: new ObjectId(retryId) });
    assert.equal(requestState.status, "AWAITING_PAYMENT");
    assert.equal(requestState.paymentStatus, "UNPAID");
    assert.equal((await call("/payments/my")).totalPaid, 81.27);
  } finally {
    await Promise.all([server, keys].map((s) => new Promise((resolve) => s.close(resolve))));
    await db.dropDatabase();
    await client.close();
  }
});
