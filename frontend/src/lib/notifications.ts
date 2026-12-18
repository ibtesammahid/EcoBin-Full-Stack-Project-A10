export interface NotificationRecord {
  id: string;
  title: string;
  message: string;
  requestId: string;
  isRead: boolean;
  createdAt: string;
  updatedAt: string;
}

function text(value: unknown, field: string, max: number) {
  if (typeof value !== "string" || !value.trim() || value.length > max) {
    throw new Error(`Invalid notification ${field}.`);
  }
  return value;
}

function record(value: unknown, message: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(message);
  }
  return value as Record<string, unknown>;
}

export function parseNotificationList(payload: unknown): NotificationRecord[] {
  const body = record(payload, "The notification list is unavailable.");
  if (!Array.isArray(body.notifications)) throw new Error("The notification list is unavailable.");
  return body.notifications.map((value: unknown) => {
    const item = record(value, "Invalid notification record.");
    const id = text(item.id, "id", 50);
    if (!/^[a-f\d]{24}$/i.test(id)) throw new Error("Invalid notification id.");
    return {
      id,
      title: text(item.title, "title", 200),
      message: text(item.message, "message", 1000),
      requestId: text(item.requestId, "requestId", 50),
      isRead: typeof item.isRead === "boolean" ? item.isRead : false,
      createdAt: text(item.createdAt, "createdAt", 50),
      updatedAt: text(item.updatedAt, "updatedAt", 50),
    };
  });
}

export function parseUnreadCount(payload: unknown): number {
  const body = record(payload, "The unread count is unavailable.");
  if (typeof body.count !== "number" || !Number.isSafeInteger(body.count) || body.count < 0) {
    throw new Error("The unread count is unavailable.");
  }
  return body.count;
}

export function formatNotificationTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently";
  return date.toLocaleString();
}
