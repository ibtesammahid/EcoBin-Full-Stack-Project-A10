import assert from "node:assert/strict";
import { once } from "node:events";
import { after, before, beforeEach, test } from "node:test";
import express from "express";
import { ObjectId } from "mongodb";
import { createAdminRecyclingCenterRouter, createPublicRecyclingCenterRouter } from "../src/routes/recycling-centers.ts";
import { handleError } from "../src/http/errors.ts";

const adminToken = "test-admin";
const operatorToken = "test-operator";
const customerToken = "test-customer";
let collections;
let server;
let base;

function equalId(left, right) {
  if (left instanceof ObjectId) return right instanceof ObjectId ? left.equals(right) : left.toString() === right;
  if (right instanceof ObjectId) return right.toString() === left;
  return left === right;
}

function matchesValue(actual, expected) {
  if (expected instanceof RegExp) return typeof actual === "string" && expected.test(actual);
  if (expected && typeof expected === "object" && "$ne" in expected) return !equalId(actual, expected.$ne);
  return equalId(actual, expected);
}

function matches(document, filter) {
  return Object.entries(filter).every(([key, expected]) => {
    if (key === "$and") return expected.every(condition => matches(document, condition));
    if (key === "$or") return expected.some(condition => matches(document, condition));
    return matchesValue(document[key], expected);
  });
}

function center(name, address, isActive, id) {
  const now = new Date("2026-01-01T00:00:00.000Z");
  return { _id: new ObjectId(id), name, address, isActive, createdAt: now, updatedAt: now };
}

function makeCollections() {
  const documents = [
    center("Green Hub", "12 River Road, Metro City", true, "700000000000000000000001"),
    center("Old Depot", "8 Harbour Street, Metro City", false, "700000000000000000000002"),
  ];
  const recyclingCenters = {
    find(filter = {}) {
      let rows = documents.filter(document => matches(document, filter));
      let offset = 0;
      let count = rows.length;
      const cursor = {
        sort(spec) {
          const fields = Object.entries(spec);
          rows = [...rows].sort((a, b) => {
            for (const [field, direction] of fields) {
              const order = String(a[field]).localeCompare(String(b[field]));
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
    async countDocuments(filter = {}) { return documents.filter(document => matches(document, filter)).length; },
    async findOne(filter = {}) { return documents.find(document => matches(document, filter)) ?? null; },
    async insertOne(document) {
      const insertedId = new ObjectId();
      documents.push({ ...document, _id: insertedId });
      return { insertedId };
    },
    async updateOne(filter, update) {
      const document = documents.find(value => matches(value, filter));
      if (!document) return { matchedCount: 0, modifiedCount: 0 };
      Object.assign(document, update.$set);
      return { matchedCount: 1, modifiedCount: 1 };
    },
  };
  return { recyclingCenters, collectionRequests: { documents: [] }, documents };
}

before(async () => {
  const app = express();
  app.use(express.json());
  const collectionsProvider = async () => collections;
  const fakeAuthenticate = (request, response, next) => {
    const token = request.get("authorization")?.replace(/^Bearer\s+/i, "");
    if (!token) {
      response.status(401).json({ error: { code: "UNAUTHORIZED" } });
      return;
    }
    const role = token === adminToken ? "ADMIN" : token === operatorToken ? "OPERATOR" : "CUSTOMER";
    request.authUser = { id: token, role };
    next();
  };
  app.use("/api/recycling-centers", createPublicRecyclingCenterRouter(collectionsProvider, fakeAuthenticate));
  app.use("/api/admin/recycling-centers", createAdminRecyclingCenterRouter(collectionsProvider, fakeAuthenticate));
  app.use(handleError);
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(() => { collections = makeCollections(); });
after(() => new Promise(resolve => server.close(resolve)));

const headers = token => ({ Authorization: `Bearer ${token}`, "Content-Type": "application/json" });
const adminHeaders = () => headers(adminToken);

test("operator choices are active-only and JWT-protected; Admin sees inactive centers", async () => {
  const anonymous = await fetch(`${base}/api/recycling-centers`);
  assert.equal(anonymous.status, 401);

  const denied = await fetch(`${base}/api/recycling-centers`, { headers: headers(customerToken) });
  assert.equal(denied.status, 403);

  const choices = await fetch(`${base}/api/recycling-centers`, { headers: headers(operatorToken) });
  assert.equal(choices.status, 200);
  const body = await choices.json();
  assert.deepEqual(body.recyclingCenters.map(value => value.name), ["Green Hub"]);
  assert.equal(body.total, 1);

  const adminList = await fetch(`${base}/api/admin/recycling-centers?status=inactive`, { headers: adminHeaders() });
  assert.equal(adminList.status, 200);
  assert.deepEqual((await adminList.json()).recyclingCenters.map(value => value.name), ["Old Depot"]);
});

test("operators cannot create or edit centers and Admin input is manually validated", async () => {
  const payload = { name: "New Center", address: "20 Market Road, Metro City", isActive: true };
  for (const method of ["POST", "PATCH"]) {
    const path = method === "POST" ? "/api/admin/recycling-centers" : "/api/admin/recycling-centers/700000000000000000000001";
    const operatorWrite = await fetch(`${base}${path}`, { method, headers: headers(operatorToken), body: JSON.stringify(payload) });
    assert.equal(operatorWrite.status, 403);
    const anonymousWrite = await fetch(`${base}${path}`, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    assert.equal(anonymousWrite.status, 401);
  }

  for (const body of [
    { name: "X", address: payload.address, isActive: true },
    { name: payload.name, address: "abc", isActive: true },
    { name: payload.name, address: payload.address, isActive: "true" },
    { name: payload.name, address: payload.address, isActive: true, role: "ADMIN" },
  ]) {
    const invalid = await fetch(`${base}/api/admin/recycling-centers`, {
      method: "POST", headers: adminHeaders(), body: JSON.stringify(body),
    });
    assert.equal(invalid.status, 400);
  }

  const invalidPatch = await fetch(`${base}/api/admin/recycling-centers/700000000000000000000001`, {
    method: "PATCH", headers: adminHeaders(), body: JSON.stringify({ address: "abc" }),
  });
  assert.equal(invalidPatch.status, 400);
  const emptyPatch = await fetch(`${base}/api/admin/recycling-centers/700000000000000000000001`, {
    method: "PATCH", headers: adminHeaders(), body: JSON.stringify({}),
  });
  assert.equal(emptyPatch.status, 400);
  const invalidId = await fetch(`${base}/api/admin/recycling-centers/not-an-id`, {
    method: "PATCH", headers: adminHeaders(), body: JSON.stringify({ isActive: false }),
  });
  assert.equal(invalidId.status, 400);
  const unknownId = await fetch(`${base}/api/admin/recycling-centers/700000000000000000000099`, {
    method: "PATCH", headers: adminHeaders(), body: JSON.stringify({ isActive: false }),
  });
  assert.equal(unknownId.status, 404);
});

test("Admin creates, searches, edits and toggles recycling centers", async () => {
  const create = await fetch(`${base}/api/admin/recycling-centers`, {
    method: "POST", headers: adminHeaders(),
    body: JSON.stringify({ name: "South Center", address: "44 Bay Avenue, Metro City", isActive: true }),
  });
  assert.equal(create.status, 201);
  const created = (await create.json()).recyclingCenter;
  assert.equal(created.isActive, true);
  assert.equal(created.name, "South Center");

  const duplicate = await fetch(`${base}/api/admin/recycling-centers`, {
    method: "POST", headers: adminHeaders(),
    body: JSON.stringify({ name: "south center", address: "44 bay avenue, metro city", isActive: true }),
  });
  assert.equal(duplicate.status, 409);
  assert.equal((await duplicate.json()).error.code, "CENTER_EXISTS");

  const edit = await fetch(`${base}/api/admin/recycling-centers/${created.id}`, {
    method: "PATCH", headers: adminHeaders(),
    body: JSON.stringify({ name: "South Recovery", address: "46 Bay Avenue, Metro City" }),
  });
  assert.equal(edit.status, 200);
  const edited = (await edit.json()).recyclingCenter;
  assert.equal(edited.name, "South Recovery");
  assert.equal(edited.isActive, true);

  const search = await fetch(`${base}/api/admin/recycling-centers?q=recovery`, { headers: adminHeaders() });
  assert.deepEqual((await search.json()).recyclingCenters.map(value => value.name), ["South Recovery"]);

  const deactivate = await fetch(`${base}/api/admin/recycling-centers/${created.id}`, {
    method: "PATCH", headers: adminHeaders(), body: JSON.stringify({ isActive: false }),
  });
  assert.equal(deactivate.status, 200);
  assert.equal((await deactivate.json()).recyclingCenter.isActive, false);

  const choices = await fetch(`${base}/api/recycling-centers`, { headers: headers(operatorToken) });
  assert.equal((await choices.json()).recyclingCenters.some(value => value.id === created.id), false);

  const reactivate = await fetch(`${base}/api/admin/recycling-centers/${created.id}`, {
    method: "PATCH", headers: adminHeaders(), body: JSON.stringify({ isActive: true }),
  });
  assert.equal(reactivate.status, 200);
  const restored = await fetch(`${base}/api/recycling-centers`, { headers: headers(operatorToken) });
  assert.equal((await restored.json()).recyclingCenters.some(value => value.id === created.id), true);
});

test("deactivation preserves historical references and centers cannot be deleted", async () => {
  const id = new ObjectId("700000000000000000000001");
  const reference = { _id: new ObjectId("800000000000000000000001"), items: [{ processingStatus: "PROCESSED", recycling: { recyclingCenterId: id, recyclableWeight: 4 } }] };
  collections.collectionRequests.documents.push(reference);
  const before = JSON.stringify(reference.items[0].recycling.recyclingCenterId);

  const deactivate = await fetch(`${base}/api/admin/recycling-centers/${id.toHexString()}`, {
    method: "PATCH", headers: adminHeaders(), body: JSON.stringify({ isActive: false }),
  });
  assert.equal(deactivate.status, 200);
  const details = await fetch(`${base}/api/admin/recycling-centers/${id.toHexString()}`, { headers: adminHeaders() });
  assert.equal(details.status, 200);
  assert.equal((await details.json()).recyclingCenter.isActive, false);
  assert.equal(JSON.stringify(collections.collectionRequests.documents[0].items[0].recycling.recyclingCenterId), before);

  const choices = await fetch(`${base}/api/recycling-centers`, { headers: headers(operatorToken) });
  assert.equal((await choices.json()).recyclingCenters.some(value => value.id === id.toHexString()), false);

  const remove = await fetch(`${base}/api/admin/recycling-centers/${id.toHexString()}`, {
    method: "DELETE", headers: adminHeaders(),
  });
  assert.equal(remove.status, 404);
  assert.equal(await collections.recyclingCenters.findOne({ _id: id }) !== null, true);
});
