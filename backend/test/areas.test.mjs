import assert from "node:assert/strict";
import { once } from "node:events";
import { after, before, beforeEach, test } from "node:test";
import express from "express";
import { ObjectId } from "mongodb";
import { createAdminAreaRouter, createPublicAreaRouter } from "../src/routes/areas.ts";
import { handleError } from "../src/http/errors.ts";

const adminToken = "test-admin";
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
  if (expected instanceof RegExp) return expected.test(actual);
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

function area(name, city, isActive, id) {
  const now = new Date("2026-01-01T00:00:00.000Z");
  return { _id: new ObjectId(id), name, city, description: `${name} pickup service`, isActive, createdAt: now, updatedAt: now };
}

function makeCollections() {
  const documents = [
    area("North Zone", "Metro City", true, "300000000000000000000001"),
    area("Old District", "Metro City", false, "300000000000000000000002"),
  ];
  const requests = [];
  const areas = {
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
    async deleteOne(filter) {
      const index = documents.findIndex(document => matches(document, filter));
      if (index < 0) return { deletedCount: 0 };
      documents.splice(index, 1);
      return { deletedCount: 1 };
    },
  };
  const collectionRequests = {
    async countDocuments(filter) {
      const id = filter["pickup.areaId"];
      return requests.filter(request => equalId(request.pickup.areaId, id)).length;
    },
  };
  return { areas, collectionRequests, documents, requests };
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
    request.authUser = { id: token, role: token === adminToken ? "ADMIN" : "CUSTOMER" };
    next();
  };
  app.use("/api/areas", createPublicAreaRouter(collectionsProvider));
  app.use("/api/admin/areas", createAdminAreaRouter(collectionsProvider, fakeAuthenticate));
  app.use(handleError);
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(() => { collections = makeCollections(); });
after(() => new Promise(resolve => server.close(resolve)));

const adminHeaders = () => ({ Authorization: `Bearer ${adminToken}`, "Content-Type": "application/json" });

test("public area choices contain active areas only and Admin can view inactive details", async () => {
  const response = await fetch(`${base}/api/areas?page=1&pageSize=10`);
  assert.equal(response.status, 200);
  const list = await response.json();
  assert.deepEqual(list.areas.map(value => value.name), ["North Zone"]);

  const inactiveId = "300000000000000000000002";
  const adminDetail = await fetch(`${base}/api/admin/areas/${inactiveId}`, { headers: adminHeaders() });
  assert.equal(adminDetail.status, 200);
  assert.equal((await adminDetail.json()).area.isActive, false);
});

test("Customer writes fail and Admin validation checks names, city, description and active status", async () => {
  const customerWrite = await fetch(`${base}/api/admin/areas`, {
    method: "POST",
    headers: { Authorization: `Bearer ${customerToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ name: "West", city: "Metro", description: "West pickup area", isActive: true }),
  });
  assert.equal(customerWrite.status, 403);

  const unauthenticated = await fetch(`${base}/api/admin/areas`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
  assert.equal(unauthenticated.status, 401);

  for (const body of [
    { name: "X", city: "Metro", description: "Short description", isActive: true },
    { name: "West", city: "M", description: "Short description", isActive: true },
    { name: "West", city: "Metro", description: "", isActive: true },
    { name: "West", city: "Metro", description: "Short description", isActive: "true" },
  ]) {
    const invalid = await fetch(`${base}/api/admin/areas`, { method: "POST", headers: adminHeaders(), body: JSON.stringify(body) });
    assert.equal(invalid.status, 400);
  }
});

test("Admin creates, details, searches, edits and activates service areas", async () => {
  const create = await fetch(`${base}/api/admin/areas`, {
    method: "POST", headers: adminHeaders(),
    body: JSON.stringify({ name: "South Zone", city: "River City", description: "Pickup coverage by the river", isActive: true }),
  });
  assert.equal(create.status, 201);
  const created = (await create.json()).area;
  assert.equal(created.isActive, true);

  const duplicate = await fetch(`${base}/api/admin/areas`, {
    method: "POST", headers: adminHeaders(),
    body: JSON.stringify({ name: "south zone", city: "river city", description: "Duplicate", isActive: true }),
  });
  assert.equal(duplicate.status, 409);

  const update = await fetch(`${base}/api/admin/areas/${created.id}`, {
    method: "PUT", headers: adminHeaders(),
    body: JSON.stringify({ name: "South East", city: "River City", description: "Updated coverage", isActive: true }),
  });
  assert.equal(update.status, 200);
  assert.equal((await update.json()).area.name, "South East");

  const deactivate = await fetch(`${base}/api/admin/areas/${created.id}`, {
    method: "PATCH", headers: adminHeaders(), body: JSON.stringify({ isActive: false }),
  });
  assert.equal((await deactivate.json()).area.isActive, false);
  const choices = await fetch(`${base}/api/areas`);
  const choiceNames = (await choices.json()).areas.map(value => value.name);
  assert.equal(choiceNames.includes("South East"), false);

  const adminList = await fetch(`${base}/api/admin/areas?q=river&status=inactive`, { headers: adminHeaders() });
  assert.equal((await adminList.json()).total, 1);
});

test("referenced areas cannot be deleted and pickup snapshots remain unchanged", async () => {
  const areaId = new ObjectId("400000000000000000000001");
  const referenced = area("Historic Area", "Old Town", true, areaId.toHexString());
  collections.documents.push(referenced);
  const pickupSnapshot = { address: "12 Historic Road", areaId, areaName: "Historic Area" };
  collections.requests.push({ pickup: pickupSnapshot });

  const before = await fetch(`${base}/api/areas`);
  assert.equal((await before.json()).areas.some(value => value.id === areaId.toHexString()), true);
  const deactivated = await fetch(`${base}/api/admin/areas/${areaId.toHexString()}`, {
    method: "PATCH", headers: adminHeaders(), body: JSON.stringify({ isActive: false }),
  });
  assert.equal((await deactivated.json()).area.isActive, false);
  const after = await fetch(`${base}/api/areas`);
  assert.equal((await after.json()).areas.some(value => value.id === areaId.toHexString()), false);

  const rejected = await fetch(`${base}/api/admin/areas/${areaId.toHexString()}`, { method: "DELETE", headers: adminHeaders() });
  assert.equal(rejected.status, 409);
  assert.equal((await collections.areas.findOne({ _id: areaId })).name, "Historic Area");
  assert.deepEqual(collections.requests[0].pickup, pickupSnapshot);

  const unused = area("Unused Area", "New Town", true, "400000000000000000000002");
  collections.documents.push(unused);
  const deleted = await fetch(`${base}/api/admin/areas/${unused._id.toHexString()}`, { method: "DELETE", headers: adminHeaders() });
  assert.equal(deleted.status, 200);
  assert.equal((await collections.areas.findOne({ _id: unused._id })), null);
});
