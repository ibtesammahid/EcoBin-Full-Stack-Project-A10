import { Router } from "express";
import type { Filter } from "mongodb";
import { authenticate, authenticatedUserId, requireRole, userIdFilter } from "../auth/jwt.js";
import { connectDatabase } from "../db.js";
import { requestStatuses, type CollectionRequest } from "../domain.js";
import { HttpError, InputError } from "../http/errors.js";
import { businessId, enumValue } from "../http/validation.js";
import { positiveInteger } from "../categories/validation.js";
import { liveRequestContext } from "../requests/context.js";
import { transitionCollectionRequest } from "../requests/transitions.js";

export const trackingRouter = Router();
trackingRouter.use(authenticate, requireRole("CUSTOMER"), (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
trackingRouter.get("/", async (req, res) => {
  const filter: Filter<CollectionRequest> = { customerId: authenticatedUserId(req) };
  const { q = "", status, sort = "newest" } = req.query;
  if (typeof q !== "string" || q.length > 100) throw new InputError("q", "Enter a request number of up to 100 characters.");
  if (q.trim()) filter.requestNumber = { $regex: q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
  if (status !== undefined) filter.status = enumValue(status, "status", requestStatuses);
  const direction = enumValue(sort, "sort", ["oldest","newest"]) === "oldest" ? 1 : -1;
  const page = positiveInteger(req.query.page, "page", 1, 1000000);
  const pageSize = positiveInteger(req.query.pageSize, "pageSize", 10, 50);
  const { collections } = await connectDatabase();
  const [requests, total] = await Promise.all([
    collections.collectionRequests.find(filter, { projection: { requestNumber: 1, createdAt: 1, estimatedFee: 1, finalFee: 1, status: 1, paymentStatus: 1, "items.categoryName": 1 } })
      .sort({ createdAt: direction, _id: direction }).skip((page-1)*pageSize).limit(pageSize).toArray(),
    collections.collectionRequests.countDocuments(filter),
  ]);
  res.json({ requests, total, page, pageSize });
});
trackingRouter.get("/:id", async (req, res) => {
  const id = businessId(req.params.id, "id");
  const { collections, users } = await liveRequestContext();
  const record = await collections.collectionRequests.findOne({ _id: id, customerId: authenticatedUserId(req) });
  if (!record) throw new HttpError(404, "NOT_FOUND", "Request not found.");
  const operator = record.operatorId ? await users.findOne<{ name: string }>(userIdFilter(record.operatorId), { projection: { name: 1 } }) : null;
  res.json({ ...record, operatorName: operator?.name ?? null });
});
trackingRouter.patch("/:id/cancel", async (req, res) => {
  const id = businessId(req.params.id, "id");
  const actor = { id: authenticatedUserId(req), role: "CUSTOMER" } as const;
  const { client } = await connectDatabase();
  const record = await client.withSession(session => session.withTransaction(() =>
    transitionCollectionRequest(liveRequestContext, id, "CANCEL", actor, req.body ?? {}, session)));
  res.json({ status: record.status });
});
