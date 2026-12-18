import { Router, type RequestHandler } from "express";
import type { ObjectId, WithId } from "mongodb";
import { authenticate } from "../auth/jwt.js";
import type { Notification } from "../domain.js";
import { InputError } from "../http/errors.js";
import { businessId } from "../http/validation.js";
import type { RequestContextProvider } from "../requests/context.js";
import { liveRequestContext } from "../requests/context.js";

function serializeNotification(notification: WithId<Notification>) {
  return {
    id: notification._id.toString(),
    title: notification.title,
    message: notification.message,
    requestId: notification.requestId.toString(),
    isRead: notification.isRead,
    createdAt: notification.createdAt,
    updatedAt: notification.updatedAt,
  };
}

function integerParam(value: unknown, field: string, fallback: number, max: number) {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^\d+$/.test(value)) throw new InputError(field, `Use a positive integer for ${field}.`);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > max) {
    throw new InputError(field, `${field} must be between 1 and ${max}.`);
  }
  return parsed;
}

function unreadParam(value: unknown) {
  if (value === undefined || value === "false") return false;
  if (value === "true") return true;
  throw new InputError("unreadOnly", "Use true or false for unreadOnly.");
}

function notFound(response: Parameters<RequestHandler>[1]) {
  response.status(404).json({ error: { code: "NOT_FOUND", message: "Notification not found." } });
}

export function createNotificationRouter(
  contextProvider: RequestContextProvider = liveRequestContext,
  authentication: RequestHandler = authenticate,
) {
  const router = Router();
  router.use(authentication);

  router.get("/unread-count", async (request, response, next) => {
    try {
      if (!request.authUser) throw new InputError("body", "Authentication is required.");
      const { collections } = await contextProvider();
      const count = await collections.notifications.countDocuments({ userId: request.authUser.id, isRead: false });
      response.json({ count });
    } catch (error) {
      next(error);
    }
  });

  router.get("/", async (request, response, next) => {
    try {
      if (!request.authUser) throw new InputError("body", "Authentication is required.");
      const page = integerParam(request.query.page, "page", 1, 1_000_000);
      const pageSize = integerParam(request.query.pageSize, "pageSize", 20, 50);
      const unreadOnly = unreadParam(request.query.unreadOnly);
      const filter = { userId: request.authUser.id, ...(unreadOnly ? { isRead: false } : {}) };
      const { collections } = await contextProvider();
      const [total, records] = await Promise.all([
        collections.notifications.countDocuments(filter),
        collections.notifications.find(filter).sort({ createdAt: -1 }).skip((page - 1) * pageSize).limit(pageSize).toArray(),
      ]);
      response.json({
        notifications: records.map(serializeNotification),
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      });
    } catch (error) {
      next(error);
    }
  });

  router.patch("/read-all", async (request, response, next) => {
    try {
      if (!request.authUser) throw new InputError("body", "Authentication is required.");
      const { collections } = await contextProvider();
      const result = await collections.notifications.updateMany(
        { userId: request.authUser.id, isRead: false },
        { $set: { isRead: true, updatedAt: new Date() } },
      );
      response.json({ updatedCount: result.modifiedCount });
    } catch (error) {
      next(error);
    }
  });

  router.patch("/:id/read", async (request, response, next) => {
    let id: ObjectId;
    try {
      id = businessId(request.params.id, "id");
    } catch (error) {
      next(error);
      return;
    }
    try {
      if (!request.authUser) throw new InputError("body", "Authentication is required.");
      const { collections } = await contextProvider();
      const notification = await collections.notifications.findOneAndUpdate(
        { _id: id, userId: request.authUser.id },
        { $set: { isRead: true, updatedAt: new Date() } },
        { returnDocument: "after" },
      );
      if (!notification) {
        notFound(response);
        return;
      }
      response.json({ notification: serializeNotification(notification) });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

export const notificationRouter = createNotificationRouter();
