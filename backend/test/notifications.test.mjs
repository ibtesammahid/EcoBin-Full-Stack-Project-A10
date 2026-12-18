import assert from "node:assert/strict";
import { once } from "node:events";
import { after, before, beforeEach, test } from "node:test";
import express from "express";
import { ObjectId } from "mongodb";
import { createNotificationRouter } from "../src/routes/notifications.ts";
import { handleError } from "../src/http/errors.ts";
import { memoryCollection } from "./support/memory.mjs";

const alice = "customer-1";
const bob = "customer-2";
const requestId = new ObjectId("100000000000000000000001");
let notifications;
let server;
let base;

function notification(userId, title, isRead, id, age) {
  const createdAt = new Date(Date.UTC(2026, 11, 18, 10, age));
  return {
    _id: new ObjectId(id),
    userId,
    requestId,
    title,
    message: `${title} message`,
    isRead,
    createdAt,
    updatedAt: createdAt,
  };
}

function makeNotifications() {
  return memoryCollection([
    notification(alice, "Alice unread", false, "400000000000000000000001", 1),
    notification(alice, "Alice read", true, "400000000000000000000002", 2),
    notification(alice, "Alice unread two", false, "400000000000000000000003", 3),
    notification(bob, "Bob private", false, "400000000000000000000004", 4),
  ]);
}

before(async () => {
  const app = express();
  app.use(express.json());
  const fakeAuthenticate = (request, response, next) => {
    const token = request.get("authorization")?.replace(/^Bearer\s+/i, "");
    if (!token) {
      response.status(401).json({ error: { code: "UNAUTHORIZED" } });
      return;
    }
    request.authUser = { id: token, role: "CUSTOMER" };
    next();
  };
  app.use("/api/notifications", createNotificationRouter(async () => ({
    collections: { notifications },
    users: memoryCollection([]),
  }), fakeAuthenticate));
  app.use(handleError);
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(() => { notifications = makeNotifications(); });
after(() => new Promise(resolve => server.close(resolve)));

const headers = token => ({ Authorization: `Bearer ${token}` });

test("notification routes require JWT and return only the signed-in user's records", async () => {
  assert.equal((await fetch(`${base}/api/notifications`)).status, 401);

  const list = await fetch(`${base}/api/notifications`, { headers: headers(alice) });
  assert.equal(list.status, 200);
  const payload = await list.json();
  assert.equal(payload.total, 3);
  assert(payload.notifications.every(item => !("userId" in item)));
  assert.deepEqual(payload.notifications.map(item => item.title), ["Alice unread two", "Alice read", "Alice unread"]);
  assert.equal(payload.notifications[0].requestId, requestId.toString());

  const unread = await fetch(`${base}/api/notifications/unread-count`, { headers: headers(alice) });
  assert.deepEqual(await unread.json(), { count: 2 });

  const filtered = await fetch(`${base}/api/notifications?unreadOnly=true&pageSize=1`, { headers: headers(alice) });
  const filteredPayload = await filtered.json();
  assert.equal(filteredPayload.total, 2);
  assert.equal(filteredPayload.notifications.length, 1);
  assert.equal(filteredPayload.totalPages, 2);
});

test("a user cannot read or mark another user's notification", async () => {
  const foreignId = "400000000000000000000004";
  const denied = await fetch(`${base}/api/notifications/${foreignId}/read`, {
    method: "PATCH", headers: headers(alice),
  });
  assert.equal(denied.status, 404);
  assert.equal(notifications.documents.find(item => item._id.toString() === foreignId).isRead, false);

  const ownId = "400000000000000000000001";
  const read = await fetch(`${base}/api/notifications/${ownId}/read`, {
    method: "PATCH", headers: headers(alice),
  });
  assert.equal(read.status, 200);
  assert.equal((await read.json()).notification.isRead, true);
  assert.equal(notifications.documents.find(item => item._id.toString() === ownId).isRead, true);
  assert.equal(notifications.documents.find(item => item._id.toString() === foreignId).isRead, false);
});

test("read-all is scoped and invalid queries are rejected", async () => {
  const result = await fetch(`${base}/api/notifications/read-all`, {
    method: "PATCH", headers: headers(alice),
  });
  assert.deepEqual(await result.json(), { updatedCount: 2 });
  assert(notifications.documents.filter(item => item.userId === alice).every(item => item.isRead));
  assert.equal(notifications.documents.find(item => item.userId === bob).isRead, false);

  const invalid = await fetch(`${base}/api/notifications?unreadOnly=yes`, { headers: headers(alice) });
  assert.equal(invalid.status, 400);
  const error = await invalid.json();
  assert.equal(error.error.field, "unreadOnly");

  const invalidId = await fetch(`${base}/api/notifications/not-an-id/read`, {
    method: "PATCH", headers: headers(alice),
  });
  assert.equal(invalidId.status, 400);
  assert.equal((await invalidId.json()).error.field, "id");
});
