import assert from "node:assert/strict";
import { once } from "node:events";
import { after, before, beforeEach, test } from "node:test";
import { memoryCollection } from "./support/memory.mjs";
import express from "express";
import { ObjectId } from "mongodb";
import { createAdminOperatorRouter } from "../src/routes/operators.ts";
import { handleError } from "../src/http/errors.ts";

const adminToken = "test-admin";
const customerToken = "test-customer";
let runtime;
let server;
let base;

function equalId(left, right) {
  if (left instanceof ObjectId) return right instanceof ObjectId ? left.equals(right) : left.toString() === right;
  if (right instanceof ObjectId) return right.toString() === left;
  return left === right;
}
function matchesValue(actual, expected) {
  if (expected instanceof RegExp) return typeof actual === "string" && expected.test(actual);
  if (expected && typeof expected === "object" && "$exists" in expected) {
    return expected.$exists ? actual !== undefined : actual === undefined;
  }
  if (expected && typeof expected === "object" && "$ne" in expected) {
    if (Array.isArray(expected.$ne)) return !expected.$ne.includes(actual);
    return !equalId(actual, expected.$ne);
  }
  if (expected && typeof expected === "object" && "$nin" in expected) return !expected.$nin.some(value => equalId(value, actual));
  if (expected && typeof expected === "object" && "$in" in expected) return expected.$in.some(value => equalId(value, actual));
  return equalId(actual, expected);
}
function matches(document, filter) {
  return Object.entries(filter).every(([key, expected]) => {
    if (key === "$and") return expected.every(condition => matches(document, condition));
    if (key === "$or") return expected.some(condition => matches(document, condition));
    return matchesValue(document[key], expected);
  });
}

function operator(id, overrides = {}) {
  return {
    _id: new ObjectId(id),
    name: "Op Name",
    email: `op-${id.slice(-4)}@example.test`,
    phone: "+15550000000",
    role: "OPERATOR",
    isActive: true,
    image: null,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

function makeRuntime() {
  const users = [
    operator("500000000000000000000001", { name: "Alice Operator", email: "alice@example.test", phone: "+15550000001" }),
    operator("500000000000000000000002", { name: "Bob Operator", email: "bob@example.test", phone: "+15550000002", isActive: false }),
  ];
  const requests = [];
  const sessions = [];
  const accounts = [];
  const verifications = [];
  const notifications = [];
  const imageUploads = [];
  const collection = (docs) => ({
    find(filter = {}, options = {}) {
      let rows = docs.filter(document => matches(document, filter));
      if (options.projection) rows = rows.map(row => ({ ...row }));
      let offset = 0;
      let count = rows.length;
      const cursor = {
        sort(spec) {
          rows = [...rows].sort((a, b) => {
            for (const [field, direction] of Object.entries(spec)) {
              const av = a[field];
              const bv = b[field];
              const order = av instanceof Date && bv instanceof Date
                ? av.getTime() - bv.getTime()
                : String(av ?? "").localeCompare(String(bv ?? ""));
              if (order) return order * direction;
            }
            return 0;
          });
          return cursor;
        },
        skip(value) { offset = value; return cursor; },
        limit(value) { count = value; return cursor; },
        async toArray() { return rows.slice(offset, offset + count); },
      };
      return cursor;
    },
    async countDocuments(filter = {}) { return docs.filter(document => matches(document, filter)).length; },
    async findOne(filter = {}) {
      const found = docs.find(document => matches(document, filter));
      return found ? { ...found } : null;
    },
    async updateOne(filter, update) {
      const document = docs.find(value => matches(value, filter));
      if (!document) return { matchedCount: 0, modifiedCount: 0 };
      Object.assign(document, update.$set);
      return { matchedCount: 1, modifiedCount: 1 };
    },
    async deleteOne(filter) {
      const index = docs.findIndex(document => matches(document, filter));
      if (index < 0) return { deletedCount: 0 };
      docs.splice(index, 1);
      return { deletedCount: 1 };
    },
    async deleteMany(filter) {
      let deletedCount = 0;
      for (let index = docs.length - 1; index >= 0; index -= 1) {
        if (matches(docs[index], filter)) { docs.splice(index, 1); deletedCount += 1; }
      }
      return { deletedCount };
    },
  });
  const db = {
    collection(name) {
      if (name === "user") return collection(users);
      if (name === "session") return collection(sessions);
      if (name === "account") return collection(accounts);
      if (name === "verification") return collection(verifications);
      if (name === "notifications") return collection(notifications);
      if (name === "imageUploads") return collection(imageUploads);
      throw new Error(`Unknown collection ${name}`);
    },
  };
  return {
    client: { startSession() { return { async withTransaction(fn) { return fn(); }, async endSession() {} }; } },
    db,
    collections: { collectionRequests: { ...collection(requests), findOneAndUpdate: memoryCollection(requests).findOneAndUpdate }, notifications: memoryCollection(notifications) },
    users, requests, sessions, accounts, verifications, notifications, imageUploads,
  };
}

before(async () => {
  const app = express();
  app.use(express.json());
  const fakeAuthenticate = (request, response, next) => {
    const token = request.get("authorization")?.replace(/^Bearer\s+/i, "");
    if (!token) { response.status(401).json({ error: { code: "UNAUTHORIZED" } }); return; }
    request.authUser = { id: token === adminToken ? "admin-id" : "customer-id", role: token === adminToken ? "ADMIN" : "CUSTOMER" };
    next();
  };
  app.use("/api/admin/operators", createAdminOperatorRouter(async () => runtime, fakeAuthenticate));
  app.use(handleError);
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = `http://127.0.0.1:${server.address().port}`;
});
beforeEach(() => { runtime = makeRuntime(); });
after(() => new Promise(resolve => server.close(resolve)));

const adminHeaders = () => ({ Authorization: `Bearer ${adminToken}`, "Content-Type": "application/json" });

test("operator listing is Admin-only and supports search/status", async () => {
  const denied = await fetch(`${base}/api/admin/operators`, { headers: { Authorization: `Bearer ${customerToken}` } });
  assert.equal(denied.status, 403);
  const unauth = await fetch(`${base}/api/admin/operators`);
  assert.equal(unauth.status, 401);

  const list = await fetch(`${base}/api/admin/operators?q=alice&status=active`, { headers: adminHeaders() });
  assert.equal(list.status, 200);
  const body = await list.json();
  assert.equal(body.total, 1);
  assert.equal(body.operators[0].name, "Alice Operator");
  assert.equal(body.operators[0].assignedRequests, 0);
});

test("Admin can inspect, edit and toggle operator but deactivation is blocked by unresolved work", async () => {
  const id = "500000000000000000000001";
  runtime.requests.push({ operatorId: id, customerId: "c1", requestNumber: "R-1", status: "ASSIGNED", createdAt: new Date("2026-02-01T00:00:00.000Z") });
  runtime.requests.push({ operatorId: id, customerId: "c1", requestNumber: "R-2", status: "COMPLETED", createdAt: new Date("2026-01-01T00:00:00.000Z") });

  const detail = await fetch(`${base}/api/admin/operators/${id}`, { headers: adminHeaders() });
  assert.equal(detail.status, 200);
  const detailBody = await detail.json();
  assert.equal(detailBody.operator.assignedRequests, 2);
  assert.equal(detailBody.operator.unresolvedRequests, 1);
  assert.equal(detailBody.assignments[0].requestNumber, "R-1");

  const edit = await fetch(`${base}/api/admin/operators/${id}`, {
    method: "PATCH", headers: adminHeaders(),
    body: JSON.stringify({ name: "Alice Updated", phone: "+15559999999" }),
  });
  assert.equal(edit.status, 200);
  assert.equal((await edit.json()).operator.name, "Alice Updated");

  const blocked = await fetch(`${base}/api/admin/operators/${id}`, {
    method: "PATCH", headers: adminHeaders(), body: JSON.stringify({ isActive: false }),
  });
  assert.equal(blocked.status, 409);
  const blockedBody = await blocked.json();
  assert.equal(blockedBody.error.code, "OPERATOR_HAS_UNRESOLVED_WORK");
  assert.equal(blockedBody.error.unresolvedRequests, 1);

  // resolve work, then deactivate
  runtime.requests[0].status = "COMPLETED";
  const deactivated = await fetch(`${base}/api/admin/operators/${id}`, {
    method: "PATCH", headers: adminHeaders(), body: JSON.stringify({ isActive: false }),
  });
  assert.equal(deactivated.status, 200);
  assert.equal((await deactivated.json()).operator.isActive, false);
});

test("delete removes only unused operator account and cleans auth records; referenced operators are preserved", async () => {
  const unusedId = "500000000000000000000002";
  runtime.sessions.push({ userId: new ObjectId(unusedId) }, { userId: "other" });
  runtime.accounts.push({ userId: new ObjectId(unusedId) });
  runtime.verifications.push({ identifier: "bob@example.test" });
  runtime.notifications.push({ userId: unusedId });
  runtime.imageUploads.push({ userId: unusedId, url: "https://res.cloudinary.com/ecobin-test/image/upload/v1/avatar.png" });

  const deleted = await fetch(`${base}/api/admin/operators/${unusedId}`, { method: "DELETE", headers: adminHeaders() });
  assert.equal(deleted.status, 200);
  assert.deepEqual(await deleted.json(), { deleted: true, id: unusedId });
  assert.equal(runtime.users.find(user => user._id.toString() === unusedId), undefined);
  assert.equal(runtime.sessions.some(s => String(s.userId) === unusedId), false);
  assert.equal(runtime.accounts.length, 0);
  assert.equal(runtime.verifications.length, 0);
  assert.equal(runtime.notifications.length, 0);
  assert.equal(runtime.imageUploads.length, 0);

  const usedId = "500000000000000000000001";
  runtime.requests.push({ operatorId: usedId, customerId: "c1", requestNumber: "R-9", status: "COMPLETED" });
  const blocked = await fetch(`${base}/api/admin/operators/${usedId}`, { method: "DELETE", headers: adminHeaders() });
  assert.equal(blocked.status, 409);
  const blockedBody = await blocked.json();
  assert.equal(blockedBody.error.code, "OPERATOR_IN_USE");
  // history preserved
  assert.equal(runtime.users.some(user => user._id.toString() === usedId), true);
  assert.equal(runtime.requests[0].operatorId, usedId);
});

test("assignment panel reads real requests and inactive operators cannot receive new work", async () => {
  const id = "500000000000000000000001";
  const request = (suffix, status, operatorId) => ({
    _id: new ObjectId(`6000000000000000000000${suffix}`),
    requestNumber: `REQ-${suffix}`,
    status,
    operatorId,
    customerId: "customer-id",
    customerName: "Test Customer",
    pickup: { areaName: "North Zone" },
    createdAt: new Date("2026-03-01T00:00:00.000Z"),
  });
  runtime.requests.push(
    request("01", "APPROVED", undefined),
    request("02", "REQUESTED", "other-operator"),
    request("03", "COMPLETED", undefined),
  );

  const choices = await fetch(`${base}/api/admin/operators/${id}/assignable`, { headers: adminHeaders() });
  assert.equal(choices.status, 200);
  const choiceBody = await choices.json();
  assert.equal(choiceBody.canAssign, true);
  assert.deepEqual(choiceBody.requests.map(item => item.requestNumber), ["REQ-01"]);
  assert.equal(choiceBody.requests[0].customerName, "Test Customer");

  const assigned = await fetch(`${base}/api/admin/operators/${id}/assignments`, {
    method: "POST", headers: adminHeaders(), body: JSON.stringify({ requestNumber: "REQ-01" }),
  });
  assert.equal(assigned.status, 200);
  const assignedBody = await assigned.json();
  assert.equal(assignedBody.operator.assignedRequests, 1);
  assert.equal(runtime.requests[0].operatorId, id);

  const taken = await fetch(`${base}/api/admin/operators/${id}/assignments`, {
    method: "POST", headers: adminHeaders(), body: JSON.stringify({ requestNumber: "REQ-02" }),
  });
  assert.equal(taken.status, 409);
  assert.equal((await taken.json()).error.code, "REQUEST_NOT_ASSIGNABLE");

  const resolved = await fetch(`${base}/api/admin/operators/${id}/assignments`, {
    method: "POST", headers: adminHeaders(), body: JSON.stringify({ requestNumber: "REQ-03" }),
  });
  assert.equal(resolved.status, 409);

  const inactive = await fetch(`${base}/api/admin/operators/500000000000000000000002/assignments`, {
    method: "POST", headers: adminHeaders(), body: JSON.stringify({ requestNumber: "REQ-02" }),
  });
  assert.equal(inactive.status, 409);
  assert.equal((await inactive.json()).error.code, "OPERATOR_INACTIVE");
});

test("operator edit validates input and rejects non-operator/user ids", async () => {
  const bad = await fetch(`${base}/api/admin/operators/not-an-id`, { method: "PATCH", headers: adminHeaders(), body: JSON.stringify({ name: "X" }) });
  assert.equal(bad.status, 400);

  const missing = await fetch(`${base}/api/admin/operators/500000000000000000000099`, { headers: adminHeaders() });
  assert.equal(missing.status, 404);

  const invalid = await fetch(`${base}/api/admin/operators/500000000000000000000001`, {
    method: "PATCH", headers: adminHeaders(), body: JSON.stringify({ phone: "bad" }),
  });
  assert.equal(invalid.status, 400);
});
