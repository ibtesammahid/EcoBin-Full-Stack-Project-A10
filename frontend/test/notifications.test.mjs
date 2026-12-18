import assert from "node:assert/strict";
import { test } from "node:test";
import { formatNotificationTime, parseNotificationList, parseUnreadCount } from "../src/lib/notifications.ts";

const notification = {
  id: "400000000000000000000001",
  title: "Pickup approved",
  message: "Request REQ-1001 was approved.",
  requestId: "100000000000000000000001",
  isRead: false,
  createdAt: "2026-12-18T10:00:00.000Z",
  updatedAt: "2026-12-18T10:00:00.000Z",
};

test("notification list parsing accepts valid records and rejects malformed ones", () => {
  assert.deepEqual(parseNotificationList({ notifications: [notification] }), [notification]);
  assert.throws(() => parseNotificationList({}), /notification list/i);
  assert.throws(() => parseNotificationList({ notifications: null }), /notification list/i);
  assert.throws(() => parseNotificationList({ notifications: [null] }), /notification record/i);
  assert.throws(() => parseNotificationList({ notifications: [{ ...notification, id: "x" }] }), /id/i);
});

test("unread counts and timestamps are parsed defensively", () => {
  assert.equal(parseUnreadCount({ count: 4 }), 4);
  for (const value of [{}, { count: -1 }, { count: "2" }, null]) {
    assert.throws(() => parseUnreadCount(value), /unread count/i);
  }
  assert.equal(formatNotificationTime("invalid"), "Recently");
  assert.match(formatNotificationTime(notification.createdAt), /2026/);
});
