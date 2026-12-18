import assert from "node:assert/strict";
import { once } from "node:events";
import { after, before, beforeEach, test } from "node:test";
import express from "express";
import { ObjectId } from "mongodb";
import { createAdminCategoryRouter, createPublicCategoryRouter } from "../src/routes/categories.ts";
import { forwardImgBBImage, matchesImage } from "../src/routes/uploads.ts";
import { handleError } from "../src/http/errors.ts";

const adminToken = "test-admin";
const customerToken = "test-customer";
const image = "https://i.ibb.co/a1b2c3/category.png";
const replacementImage = "https://i.ibb.co/d4e5f6/replacement.webp";
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=", "base64");
let collections;
let server;
let base;

function equalId(left, right) {
  if (left instanceof ObjectId) return right instanceof ObjectId ? left.equals(right) : left.toString() === right;
  if (right instanceof ObjectId) return right.toString() === left;
  return left === right;
}

function matchesValue(actual, expected) {
  if (expected instanceof RegExp) return Array.isArray(actual) ? actual.some(value => expected.test(value)) : expected.test(actual);
  if (expected && typeof expected === "object" && "$ne" in expected) return !equalId(actual, expected.$ne);
  if (expected && typeof expected === "object" && "$elemMatch" in expected) {
    const condition = expected.$elemMatch;
    return Array.isArray(actual) && actual.some(item => Object.entries(condition).every(([key, value]) => matchesValue(item[key], value)));
  }
  return equalId(actual, expected);
}

function matches(document, filter) {
  return Object.entries(filter).every(([key, expected]) => {
    if (key === "$and") return expected.every(condition => matches(document, condition));
    if (key === "$or") return expected.some(condition => matches(document, condition));
    return matchesValue(document[key], expected);
  });
}

function category(name, isActive, id) {
  const now = new Date("2026-01-01T00:00:00.000Z");
  return {
    _id: new ObjectId(id), name, description: `${name} materials`, image, examples: ["Sample", "Clean item"],
    pricePerKg: 2.5, isActive, createdAt: now, updatedAt: now,
  };
}

function makeCollections() {
  const documents = [
    category("Cardboard", true, "100000000000000000000001"),
    category("Glass", false, "100000000000000000000002"),
  ];
  const requests = [];
  const categories = {
    find(filter = {}) {
      let rows = documents.filter(document => matches(document, filter));
      let offset = 0;
      let count = rows.length;
      const cursor = {
        sort(spec) {
          const [field, direction] = Object.entries(spec)[0];
          rows = [...rows].sort((a, b) => String(a[field]).localeCompare(String(b[field])) * direction);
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
      const id = filter.items.$elemMatch.categoryId;
      return requests.filter(request => request.items.some(item => equalId(item.categoryId, id))).length;
    },
  };
  return { categories, collectionRequests, documents, requests };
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
  app.use("/api/categories", createPublicCategoryRouter(collectionsProvider));
  app.use("/api/admin/categories", createAdminCategoryRouter(collectionsProvider, fakeAuthenticate));
  app.use(handleError);
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(() => { collections = makeCollections(); });
after(() => new Promise(resolve => server.close(resolve)));

function adminHeaders() {
  return { Authorization: `Bearer ${adminToken}`, "Content-Type": "application/json" };
}

test("public categories paginate/search active entries and hide inactive details", async () => {
  const list = await fetch(`${base}/api/categories?page=1&pageSize=1`);
  assert.equal(list.status, 200);
  const payload = await list.json();
  assert.equal(payload.total, 1);
  assert.equal(payload.categories[0].name, "Cardboard");

  const search = await fetch(`${base}/api/categories?q=clean%20item`);
  assert.equal((await search.json()).total, 1);
  const active = await fetch(`${base}/api/categories/100000000000000000000001`);
  assert.equal(active.status, 200);
  const inactive = await fetch(`${base}/api/categories/100000000000000000000002`);
  assert.equal(inactive.status, 404);
});

test("only admins can access category management; server validates pricing and ImgBB URLs", async () => {
  const unauthenticated = await fetch(`${base}/api/admin/categories`);
  assert.equal(unauthenticated.status, 401);
  const denied = await fetch(`${base}/api/admin/categories`, {
    method: "POST", headers: { Authorization: `Bearer ${customerToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  assert.equal(denied.status, 403);

  const invalidPrice = await fetch(`${base}/api/admin/categories`, {
    method: "POST", headers: adminHeaders(),
    body: JSON.stringify({ name: "Invalid", description: "Bad price", image, examples: ["Example"], pricePerKg: -1, isActive: true }),
  });
  assert.equal(invalidPrice.status, 400);

  const invalidImage = await fetch(`${base}/api/admin/categories`, {
    method: "POST", headers: adminHeaders(),
    body: JSON.stringify({ name: "Invalid", description: "Bad image", image: "https://res.cloudinary.com/test/image.png", examples: ["Example"], pricePerKg: 0, isActive: true }),
  });
  assert.equal(invalidImage.status, 400);
});

test("admin creates, searches, edits, activates and pages through category records", async () => {
  const create = await fetch(`${base}/api/admin/categories`, {
    method: "POST", headers: adminHeaders(),
    body: JSON.stringify({ name: "Plastic", description: "Accepted plastic materials", image, examples: ["PET bottle", "Clean container"], pricePerKg: 0, isActive: true }),
  });
  assert.equal(create.status, 201, JSON.stringify(await create.clone().json()));
  const created = (await create.json()).category;
  assert.equal(created.pricePerKg, 0);
  assert.equal(created.isActive, true);
  const detail = await fetch(`${base}/api/admin/categories/${created.id}`, { headers: adminHeaders() });
  assert.equal(detail.status, 200);
  assert.equal((await detail.json()).category.name, "Plastic");

  const duplicate = await fetch(`${base}/api/admin/categories`, {
    method: "POST", headers: adminHeaders(),
    body: JSON.stringify({ name: "PLASTIC", description: "Duplicate", image, examples: ["Item"], pricePerKg: 1, isActive: true }),
  });
  assert.equal(duplicate.status, 409);

  const update = await fetch(`${base}/api/admin/categories/${created.id}`, {
    method: "PUT", headers: adminHeaders(),
    body: JSON.stringify({ name: "Recycled Plastic", description: "Updated details", image: replacementImage, examples: ["Bottle"], pricePerKg: 3.75, isActive: true }),
  });
  assert.equal(update.status, 200);
  assert.equal((await update.json()).category.image, replacementImage);

  const deactivate = await fetch(`${base}/api/admin/categories/${created.id}`, {
    method: "PATCH", headers: adminHeaders(), body: JSON.stringify({ isActive: false }),
  });
  assert.equal((await deactivate.json()).category.isActive, false);
  const list = await fetch(`${base}/api/admin/categories?status=inactive&q=recycled&page=1&pageSize=1`, { headers: adminHeaders() });
  const page = await list.json();
  assert.equal(page.total, 1);
  assert.equal(page.categories[0].name, "Recycled Plastic");
});

test("delete removes unused categories but deactivates referenced categories without changing snapshots", async () => {
  const usedId = new ObjectId("200000000000000000000001");
  const unusedId = new ObjectId("200000000000000000000002");
  const used = category("Referenced", true, usedId.toHexString());
  const unused = category("Unused", true, unusedId.toHexString());
  collections.documents.push(used, unused);
  const snapshot = { categoryId: usedId, categoryName: used.name, pricePerKg: used.pricePerKg };
  collections.requests.push({ items: [snapshot] });

  const usedResponse = await fetch(`${base}/api/admin/categories/${usedId.toHexString()}`, { method: "DELETE", headers: adminHeaders() });
  assert.equal(usedResponse.status, 200);
  assert.equal((await usedResponse.json()).action, "deactivated");
  assert.equal((await collections.categories.findOne({ _id: usedId })).isActive, false);
  assert.deepEqual(collections.requests[0].items[0], snapshot);

  const unusedResponse = await fetch(`${base}/api/admin/categories/${unusedId.toHexString()}`, { method: "DELETE", headers: adminHeaders() });
  assert.equal(unusedResponse.status, 200);
  assert.equal((await unusedResponse.json()).action, "deleted");
  assert.equal(await collections.categories.findOne({ _id: unusedId }), null);
});

test("ImgBB upload forwards validated image data and rejects non-ImgBB URLs", async () => {
  assert.equal(matchesImage(png, "image/png"), true);
  const uploaded = await forwardImgBBImage(png, "image/png", "test-imgbb-key", async (target, init) => {
    assert.equal(target, "https://api.imgbb.com/1/upload");
    assert.equal(init.method, "POST");
    assert.equal(init.body.get("key"), "test-imgbb-key");
    const file = init.body.get("image");
    assert.equal(file.type, "image/png");
    assert.deepEqual(Buffer.from(await file.arrayBuffer()), png);
    return Response.json({ data: { url: image } });
  });
  assert.equal(uploaded, image);
  await assert.rejects(forwardImgBBImage(png, "image/png", "test", async () => Response.json({ data: { url: replacementImage.replace("i.ibb.co", "other.example") } })));
  await assert.rejects(forwardImgBBImage(png, "image/png", "test", async () => new Response(null, { status: 502 })));
});
