import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { ObjectId } from "mongodb";
import { parsePickup, priceItems, submitPickup } from "../src/routes/pickup.ts";
import { connectDatabase } from "../src/db.ts";

const cats = [2, 5].map((pricePerKg, i) => ({ _id: new ObjectId(), name: "Category " + i, pricePerKg, isActive: true }));
const area = { _id: new ObjectId(), name: "North", city: "Dhaka", isActive: true };
const body = {
  submissionId: randomUUID(), items: cats.map(c => ({ categoryId: String(c._id), estimatedWeight: 3 })),
  pickup: { areaId: String(area._id), address: "12 Main Road", preferredDate: "2099-12-01", preferredTimeSlot: "Morning" },
};

test("prices two distinct categories and rejects stale categories, duplicate items and forged prices", () => {
  const { items } = parsePickup(body);
  const priced = priceItems(items, cats);
  assert.equal(priced.estimatedFee, 21);
  assert.deepEqual(priced.items.map(i => i.processingStatus), ["PENDING", "PENDING"]);
  assert.throws(() => priceItems(items, cats.slice(0, 1)));
  assert.throws(() => parsePickup({ ...body, items: [body.items[0], body.items[0]] }));
  assert.throws(() => parsePickup({ ...body, items: [{ ...body.items[0], pricePerKg: 0 }] }));
});

test("optional pickup photos must belong to the configured Cloudinary account", () => {
  const original = process.env.CLOUDINARY_CLOUD_NAME;
  process.env.CLOUDINARY_CLOUD_NAME = "pickup-fixture";
  const parseImage = image => parsePickup({ ...body, items: [{ ...body.items[0], image }] }).items[0].image;
  try {
    const image = "https://res.cloudinary.com/pickup-fixture/image/upload/v1/waste.png";
    assert.equal(parseImage(image), image);
    assert.equal(parseImage(""), undefined);
    assert.throws(() => parseImage(image.replace("pickup-fixture", "other-cloud")));
    assert.throws(() => parseImage("https://example.test/photo.png"));
  } finally {
    if (original === undefined) delete process.env.CLOUDINARY_CLOUD_NAME;
    else process.env.CLOUDINARY_CLOUD_NAME = original;
  }
});

test("pickup creation is atomic, snapshots prices and rechecks the area", { skip: !process.env.PICKUP_TEST_MONGODB_URI }, async () => {
  Object.assign(process.env, { NODE_ENV: "test", MONGODB_URI: process.env.PICKUP_TEST_MONGODB_URI, MONGODB_DB_DEV: "pickup_test_" + randomUUID() });
  const { db, client, collections } = await connectDatabase();
  try {
    await db.collection("user").insertMany([
      { _id: "customer", role: "CUSTOMER", isActive: true, name: "Test", phone: "0123456789" },
      { _id: "admin", role: "ADMIN", isActive: true },
    ]);
    await collections.categories.insertMany(cats);
    await collections.areas.insertOne(area);
    const input = parsePickup(body);
    const receipts = await Promise.all([submitPickup("customer", input), submitPickup("customer", input)]);
    assert.deepEqual(receipts[0], receipts[1]);
    assert.equal(await collections.collectionRequests.countDocuments(), 1);
    assert.equal(await collections.notifications.countDocuments({ userId: "admin" }), 1);
    await collections.categories.updateOne({ _id: cats[0]._id }, { $set: { pricePerKg: 100 } });
    const saved = await collections.collectionRequests.findOne({});
    assert.equal(saved.items[0].pricePerKg, 2);
    assert.equal(saved.estimatedFee, 21);
    assert.equal(saved.status, "REQUESTED");
    assert.equal(saved.paymentStatus, "UNPAID");
    assert.equal(saved.statusHistory[0].changedBy, "customer");
    await collections.areas.updateOne({ _id: area._id }, { $set: { isActive: false } });
    await assert.rejects(submitPickup("customer", { ...input, submissionId: randomUUID() }), /area/);
  } finally { await db.dropDatabase(); await client.close(); }
});
