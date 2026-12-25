import { apiFetch } from "@/lib/api-client";
import { parseNotificationList, parseUnreadCount, type NotificationRecord } from "@/lib/notifications.ts";

export interface NotificationSnapshot {
  notifications: NotificationRecord[];
  unreadCount: number;
  loading: boolean;
  error: string;
}

const emptySnapshot: NotificationSnapshot = {
  notifications: [],
  unreadCount: 0,
  loading: true,
  error: "",
};

let snapshot = emptySnapshot;
let generation = 0;
let started = false;
const listeners = new Set<() => void>();

function publish(next: Partial<NotificationSnapshot>) {
  snapshot = { ...snapshot, ...next };
  listeners.forEach(listener => listener());
}

function failureMessage(cause: unknown, fallback: string) {
  const body = cause instanceof Error ? cause.message : "";
  return body || fallback;
}

async function readJson(response: Response, fallback: string) {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = body && typeof body === "object" && "error" in body
      ? (body.error as { message?: string }).message
      : undefined;
    throw new Error(message || fallback);
  }
  return body;
}

export const notificationStore = {
  reset() {
    generation++;
    publish(emptySnapshot);
  },

  subscribe(listener: () => void) {
    listeners.add(listener);
    if (!started) {
      started = true;
      void notificationStore.refresh();
    }
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) started = false;
    };
  },

  getSnapshot() {
    return snapshot;
  },

  getServerSnapshot() {
    return emptySnapshot;
  },

  async refresh() {
    const current = ++generation;
    publish({ loading: true, error: "" });
    try {
      const [listResponse, countResponse] = await Promise.all([
        apiFetch("/api/notifications?page=1&pageSize=20", { cache: "no-store" }),
        apiFetch("/api/notifications/unread-count", { cache: "no-store" }),
      ]);
      const [listBody, countBody] = await Promise.all([
        readJson(listResponse, "Could not load notifications."),
        readJson(countResponse, "Could not load the unread count."),
      ]);
      if (current === generation) {
        publish({
          notifications: parseNotificationList(listBody),
          unreadCount: parseUnreadCount(countBody),
          loading: false,
          error: "",
        });
      }
    } catch (cause) {
      if (current === generation) {
        publish({ loading: false, error: failureMessage(cause, "Could not load notifications.") });
      }
    }
  },

  async markRead(id: string) {
    const current = ++generation;
    publish({ loading: true, error: "" });
    try {
      const response = await apiFetch(`/api/notifications/${id}/read`, { method: "PATCH" });
      await readJson(response, "Could not mark this notification as read.");
      if (current === generation) await notificationStore.refresh();
    } catch (cause) {
      if (current === generation) {
        publish({ loading: false, error: failureMessage(cause, "Could not update this notification.") });
      }
    }
  },

  async markAllRead() {
    const current = ++generation;
    publish({ loading: true, error: "" });
    try {
      const response = await apiFetch("/api/notifications/read-all", { method: "PATCH" });
      await readJson(response, "Could not mark notifications as read.");
      if (current === generation) await notificationStore.refresh();
    } catch (cause) {
      if (current === generation) {
        publish({ loading: false, error: failureMessage(cause, "Could not update notifications.") });
      }
    }
  },
};
