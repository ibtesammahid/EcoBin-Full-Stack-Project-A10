import type { ClientSession, ObjectId } from "mongodb";
import type { Notification, UserId } from "../domain.js";
import type { RequestCollections, RequestContext } from "../requests/context.js";

export interface NotificationInput {
  userIds: readonly UserId[];
  requestId: ObjectId;
  title: string;
  message: string;
}

function cleanText(value: string, field: string, max: number) {
  const text = value.trim().slice(0, max);
  if (!text) throw new Error(`${field} must not be empty.`);
  return text;
}

export function createNotificationWriter(collection: RequestCollections["notifications"]) {
  return async function notify(input: NotificationInput, session?: ClientSession): Promise<void> {
    const recipients = [...new Set(input.userIds.map(id => id.trim()).filter(Boolean))];
    if (!recipients.length) return;
    const now = new Date();
    const documents = recipients.map(userId => ({
      userId,
      requestId: input.requestId,
      title: cleanText(input.title, "title", 120),
      message: cleanText(input.message, "message", 500),
      isRead: false,
      createdAt: now,
      updatedAt: now,
    })) satisfies Omit<Notification, "_id">[];
    await collection.insertMany(documents, session ? { session } : {});
  };
}

export async function activeRoleIds(users: RequestContext["users"], role: string, session?: ClientSession): Promise<UserId[]> {
  const records = await users.find({ role, isActive: true }, { projection: { _id: 1 }, ...(session && { session }) }).toArray();
  return records.map(record => String(record._id));
}
