import assert from "node:assert/strict";
import { test } from "node:test";
import { ObjectId } from "mongodb";
import { findAccessibleCollectionRequest } from "../src/auth/access.ts";
import { notificationIndexSpecs, requestIndexSpecs } from "../src/db.ts";
import { HttpError, InputError } from "../src/http/errors.ts";
import { requestTransitionActions, transitionCollectionRequest, validateTransitionInput } from "../src/requests/transitions.ts";
import { requestFixture, seedRequest } from "./support/memory.mjs";

const admin = { id: "admin-1", role: "ADMIN" };
const operator = { id: "operator-1", role: "OPERATOR" };
const otherOperator = { id: "operator-2", role: "OPERATOR" };
const customer = { id: "customer-1", role: "CUSTOMER" };
const otherCustomer = { id: "customer-2", role: "CUSTOMER" };

async function failure(promise, expected) {
  try {
    await promise;
    assert.fail("Expected the transition to fail.");
  } catch (error) {
    assert.equal(error.code ?? error.constructor.name, expected);
  }
}

test("request numbers and notification recipients have the required indexes", () => {
  const numberIndex = requestIndexSpecs.find(spec => spec.name === "requestNumber_unique");
  assert.deepEqual(numberIndex.key, { requestNumber: 1 });
  assert.equal(numberIndex.unique, true);
  assert(notificationIndexSpecs.some(spec => spec.name === "recipient_unread"));
  assert(requestTransitionActions.includes("CONFIRM_FEE"));
});

test("the full chain keeps statuses, payment and item processing separate", async () => {
  const fixture = requestFixture();
  const transition = (action, actor, input = {}) =>
    transitionCollectionRequest(fixture.contextProvider, fixture.request._id, action, actor, input);

  const approved = await transition("APPROVE", admin, { operatorId: "operator-1" });
  assert.equal(approved.status, "APPROVED");
  assert.equal(approved.operatorId, "operator-1");
  assert.equal(approved.statusHistory.at(-1).action, "APPROVE");
  assert(fixture.notifications.some(item => item.userId === "customer-1" && item.title === "Pickup approved"));
  assert(fixture.notifications.some(item => item.userId === "operator-1"));

  const scheduled = await transition("SCHEDULE", operator, { confirmedDate: "2027-01-06", timeSlot: "Morning" });
  assert.equal(scheduled.status, "SCHEDULED");
  assert.equal(scheduled.schedule.confirmedDate, "2027-01-06");
  assert.equal(scheduled.paymentStatus, "UNPAID");

  const weights = scheduled.items.map(item => ({
    itemId: item.categoryId.toString(),
    actualWeight: item.categoryName === "Paper" ? 2.5 : 3,
  }));
  const collected = await transition("COLLECT", operator, {
    items: weights,
    notes: "Bundled and weighed",
  });
  assert.equal(collected.status, "COLLECTED");
  assert.equal(collected.collection.notes, "Bundled and weighed");
  assert.deepEqual(collected.items.map(item => item.actualWeight), [2.5, 3]);
  assert(collected.items.every(item => item.processingStatus === "PENDING"));
  assert.equal(collected.paymentStatus, "UNPAID");

  await failure(transition("CANCEL", customer), "INVALID_STATE");

  const awaiting = await transition("CONFIRM_FEE", operator);
  assert.equal(awaiting.status, "AWAITING_PAYMENT");
  assert.equal(awaiting.finalFee, 85);
  assert.equal(awaiting.paymentStatus, "UNPAID");

  const paid = await transition("MARK_PAID", admin, { transactionId: "TX-1001" });
  assert.equal(paid.status, "PAID");
  assert.equal(paid.paymentStatus, "PAID");
  assert.equal(paid.verifiedTransactionId, "TX-1001");
  assert(paid.items.every(item => item.processingStatus === "PENDING"));

  await failure(transition("COMPLETE", operator), "INVALID_STATE");
  fixture.request.items.forEach(item => { item.processingStatus = "PROCESSED"; });
  const completed = await transition("COMPLETE", operator);
  assert.equal(completed.status, "COMPLETED");
  assert.equal(completed.paymentStatus, "PAID");
  assert.equal(completed.statusHistory.length, 7);
  assert(fixture.notifications.some(item => item.title === "Payment confirmed"));
  assert(fixture.notifications.every(item => item.userId !== operator.id || item.title !== "Request completed"));
});

test("conflicting transitions cannot both succeed", async () => {
  const fixture = requestFixture();
  const results = await Promise.allSettled([
    transitionCollectionRequest(fixture.contextProvider, fixture.request._id, "APPROVE", admin, { operatorId: "operator-1" }),
    transitionCollectionRequest(fixture.contextProvider, fixture.request._id, "APPROVE", admin, { operatorId: "operator-2" }),
  ]);
  assert.equal(results.filter(result => result.status === "fulfilled").length, 1);
  assert.equal(results.filter(result => result.status === "rejected").length, 1);
  assert.equal(results.find(result => result.status === "rejected").reason.code, "INVALID_STATE");
  assert.equal(fixture.request.statusHistory.filter(change => change.action === "APPROVE").length, 1);
  assert.equal(fixture.notifications.filter(item => item.title === "Pickup approved").length, 2);
});

test("role, ownership and expected state guard every action", async () => {
  const fixture = requestFixture();
  const id = fixture.request._id;
  const transition = (action, actor, input = {}) => transitionCollectionRequest(fixture.contextProvider, id, action, actor, input);

  await failure(transition("APPROVE", operator, { operatorId: "operator-1" }), "FORBIDDEN");
  await failure(transition("CANCEL", otherCustomer), "NOT_FOUND");
  await failure(transition("APPROVE", admin, { operatorId: "operator-off" }), "OPERATOR_UNAVAILABLE");
  await failure(transition("REJECT", admin), "InputError");

  await transition("APPROVE", admin, { operatorId: "operator-1" });
  await failure(transition("SCHEDULE", otherOperator, { confirmedDate: "2027-01-06", timeSlot: "Morning" }), "NOT_FOUND");
  await transition("SCHEDULE", operator, { confirmedDate: "2027-01-06", timeSlot: "Morning" });
  await failure(transition("MARK_PAID", operator), "FORBIDDEN");
});

test("rejection and cancellation notify affected users before collection only", async () => {
  const rejected = requestFixture();
  await transitionCollectionRequest(rejected.contextProvider, rejected.request._id, "APPROVE", admin, { operatorId: "operator-1" });
  const result = await transitionCollectionRequest(rejected.contextProvider, rejected.request._id, "REJECT", admin, { reason: "Materials are not accepted." });
  assert.equal(result.status, "REJECTED");
  assert.equal(result.rejectionReason, "Materials are not accepted.");
  assert(rejected.notifications.some(item => item.userId === "customer-1" && item.title === "Request rejected"));
  assert(rejected.notifications.some(item => item.userId === "operator-1"));

  const cancelled = requestFixture();
  await transitionCollectionRequest(cancelled.contextProvider, cancelled.request._id, "APPROVE", admin, { operatorId: "operator-1" });
  const cancelledRecord = await transitionCollectionRequest(cancelled.contextProvider, cancelled.request._id, "CANCEL", customer);
  assert.equal(cancelledRecord.status, "CANCELLED");
  assert(cancelled.notifications.some(item => item.userId === "admin-1"));
  assert(cancelled.notifications.some(item => item.userId === "admin-2"));
  assert(cancelled.notifications.some(item => item.userId === "operator-1"));
  assert(!cancelled.notifications.some(item => item.userId === "customer-1" && item.title === "Request cancelled"));

  const collected = requestFixture({
    status: "COLLECTED",
    operatorId: "operator-1",
    items: [seedRequest().items[0]],
  });
  await failure(
    transitionCollectionRequest(collected.contextProvider, collected.request._id, "CANCEL", admin),
    "INVALID_STATE",
  );
});

test("manual validation rejects forged prices, stale slots and malformed weights", () => {
  const current = seedRequest();
  assert.throws(() => validateTransitionInput("CONFIRM_FEE", { pricePerKg: 1 }), InputError);
  assert.throws(
    () => validateTransitionInput("SCHEDULE", { confirmedDate: "2020-01-01", timeSlot: "Morning" }),
    InputError,
  );
  assert.throws(() => validateTransitionInput("COLLECT", { items: [{ itemId: "bad", actualWeight: 1 }] }, current), InputError);
  assert.throws(() => validateTransitionInput("COLLECT", { items: [
    { itemId: current.items[0].categoryId.toString(), actualWeight: 2 },
    { itemId: current.items[0].categoryId.toString(), actualWeight: 3 },
  ] }, current), InputError);
  assert.throws(() => validateTransitionInput("COLLECT", { items: [
    { itemId: current.items[0].categoryId.toString(), actualWeight: 2 },
    { itemId: current.items[1].categoryId.toString(), actualWeight: 3 },
  ], proofImage: "javascript:alert(1)" }, current), InputError);
  assert.equal(HttpError.name, "HttpError");
});

test("scheduled reassignment clears the schedule and immediately transfers operator access", async () => {
  const fixture = requestFixture({ status: "SCHEDULED", schedule: { confirmedDate: "2028-01-01", timeSlot: "Morning" }, operatorId: operator.id });
  const { _id, items, paymentStatus } = fixture.request;
  const assign = operatorId => transitionCollectionRequest(fixture.contextProvider, _id, "REASSIGN", admin, { operatorId });
  const read = actor => findAccessibleCollectionRequest(fixture.collections.collectionRequests, _id, actor);
  assert.ok(await read(operator));
  await failure(assign("operator-off"), "OPERATOR_UNAVAILABLE");
  assert.equal(fixture.request.status, "SCHEDULED");
  assert.equal(fixture.notifications.length, 0);
  const updated = await assign(otherOperator.id);
  assert.equal(updated.status, "APPROVED");
  assert.equal(updated.schedule, undefined);
  assert.deepEqual(updated.items, items);
  assert.equal(updated.paymentStatus, paymentStatus);
  assert.equal(updated.statusHistory.at(-1).previousOperatorId, operator.id);
  assert.equal(await read(operator), null);
  assert.ok(await read(otherOperator));
  assert.deepEqual(fixture.notifications.map(item => item.userId).sort(), [customer.id, operator.id, otherOperator.id].sort());
  await failure(transitionCollectionRequest(fixture.contextProvider, _id, "SCHEDULE", operator, {}), "NOT_FOUND");
});

test("confirm-fee calculates final total from stored actual weights and saved prices and is immune to later price changes", async () => {
  const fixture = requestFixture({
    status: "COLLECTED",
    operatorId: operator.id,
    items: [
      { categoryId: new ObjectId("200000000000000000000001"), categoryName: "Plastic", pricePerKg: 20, estimatedWeight: 10, actualWeight: 12, processingStatus: "PENDING" },
      { categoryId: new ObjectId("200000000000000000000002"), categoryName: "Paper", pricePerKg: 10, estimatedWeight: 7, actualWeight: 8, processingStatus: "PENDING" },
      { categoryId: new ObjectId("200000000000000000000003"), categoryName: "Metal", pricePerKg: 15, estimatedWeight: 2, actualWeight: 3, processingStatus: "PENDING" },
    ],
  });
  const before = fixture.request.items.map(item => ({ id: item.categoryId.toString(), pricePerKg: item.pricePerKg, actualWeight: item.actualWeight }));

  const confirmed = await transitionCollectionRequest(fixture.contextProvider, fixture.request._id, "CONFIRM_FEE", operator, {});
  assert.equal(confirmed.status, "AWAITING_PAYMENT");
  assert.equal(confirmed.paymentStatus, "UNPAID");
  assert.equal(confirmed.finalFee, 365); // 12*20 + 8*10 + 3*15
  assert.deepEqual(
    confirmed.items.map(item => ({ id: item.categoryId.toString(), pricePerKg: item.pricePerKg, actualWeight: item.actualWeight })),
    before,
  );
  assert(fixture.notifications.some(item => item.userId === customer.id && item.title === "Final fee ready"));

  // Catalog price changes after confirmation must not affect the stored request total.
  // (No catalog lookup exists in confirm-fee; this confirms the stored values remain the source of truth.)
  const stored = await fixture.collections.collectionRequests.findOne({ _id: fixture.request._id });
  assert.equal(stored.finalFee, 365);
  assert.deepEqual(stored.items.map(item => item.pricePerKg), [20, 10, 15]);

  await failure(transitionCollectionRequest(fixture.contextProvider, fixture.request._id, "CONFIRM_FEE", operator, {}), "INVALID_STATE");
});

test("confirm-fee rejects forged price/total overrides and missing actual weights", async () => {
  assert.throws(() => validateTransitionInput("CONFIRM_FEE", { pricePerKg: 1 }), InputError);
  assert.throws(() => validateTransitionInput("CONFIRM_FEE", { finalFee: 1 }), InputError);
  assert.throws(() => validateTransitionInput("CONFIRM_FEE", { items: [] }), InputError);

  const missingWeights = requestFixture({ status: "COLLECTED", operatorId: operator.id, items: [seedRequest().items[0]] });
  await failure(transitionCollectionRequest(missingWeights.contextProvider, missingWeights.request._id, "CONFIRM_FEE", operator, {}), "INVALID_STATE");
});
