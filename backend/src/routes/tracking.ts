import { pagination, listResult, direction as sortDirection } from "../http/list.js";
import { checkout } from "../payments/checkout.js";
import { Router } from "express";
import type { Filter } from "mongodb";
import { authenticate, authenticatedUserId, requireRole, userIdFilter } from "../auth/jwt.js";
import { connectDatabase } from "../db.js";
import { requestStatuses, paymentStatuses, type CollectionRequest } from "../domain.js";
import { HttpError, InputError } from "../http/errors.js";
import { businessId, enumValue } from "../http/validation.js";
import { liveRequestContext } from "../requests/context.js";
import { transitionCollectionRequest } from "../requests/transitions.js";

function scopedRequests(role: "CUSTOMER" | "OPERATOR") {
  const ownerField = role === "CUSTOMER" ? "customerId" : "operatorId";
  const router = Router();
  router.use(authenticate, requireRole(role), (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  router.get("/", async (req, res) => {
    const owner = authenticatedUserId(req);
    if (role === "CUSTOMER") await checkout.sweep({ customerId: owner }, 10);
    const filter: Filter<CollectionRequest> = { [ownerField]: owner };
    const { q = "", status, sort = "newest" } = req.query;
    if (typeof q !== "string" || q.length > 100) throw new InputError("q", "Enter a request number of up to 100 characters.");
    if (q.trim()) filter.requestNumber = { $regex: q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    if (status !== undefined) filter.status = enumValue(status, "status", requestStatuses);
    if (req.query.paymentStatus !== undefined) filter.paymentStatus = enumValue(req.query.paymentStatus, "paymentStatus", paymentStatuses);
    const direction = sortDirection(sort);
    const { page, pageSize } = pagination(req.query);
    const { collections } = await connectDatabase();
    const [requests, total] = await Promise.all([
      collections.collectionRequests.find(filter, { projection: { customerName: 1, requestNumber: 1, createdAt: 1, estimatedFee: 1, finalFee: 1, status: 1, paymentStatus: 1, "items.categoryName": 1 } })
        .sort({ createdAt: direction, _id: direction }).skip((page-1)*pageSize).limit(pageSize).toArray(),
      collections.collectionRequests.countDocuments(filter),
    ]);
    res.json({ requests, ...listResult(requests, page, pageSize, total) });
  });
  router.get("/:id", async (req, res) => {
    const id = businessId(req.params.id, "id");
    if (role === "CUSTOMER") await checkout.sweep({requestId:id,customerId:authenticatedUserId(req)},1);
    const { collections, users } = await liveRequestContext();
    const record = await collections.collectionRequests.findOne({ _id: id, [ownerField]: authenticatedUserId(req) });
    if (!record) throw new HttpError(404, "NOT_FOUND", "Request not found.");
    const operator = record.operatorId ? await users.findOne<{ name: string }>(userIdFilter(record.operatorId), { projection: { name: 1 } }) : null;
    res.json({ ...record, operatorName: operator?.name ?? null });
  });
  return router;
}

export const trackingRouter = scopedRequests("CUSTOMER");
trackingRouter.patch("/:id/cancel", async (req, res) => {
  const id = businessId(req.params.id, "id");
  const actor = { id: authenticatedUserId(req), role: "CUSTOMER" } as const;
  const { client } = await connectDatabase();
  const record = await client.withSession(session => session.withTransaction(() =>
    transitionCollectionRequest(liveRequestContext, id, "CANCEL", actor, req.body ?? {}, session)));
  res.json({ status: record.status });
});

export const operatorRequestsRouter = scopedRequests("OPERATOR");
for (const action of ["SCHEDULE", "COLLECT", "CONFIRM_FEE"] as const) {
  const path = action === "CONFIRM_FEE" ? "/:id/confirm-fee" : `/:id/${action.toLowerCase()}`;
  operatorRequestsRouter.patch(path, async (req, res) => {
    const id = businessId(req.params.id, "id");
    const actor = { id: authenticatedUserId(req), role: "OPERATOR" } as const;
    const { client } = await connectDatabase();
    const record = await client.withSession(session => session.withTransaction(() =>
      transitionCollectionRequest(liveRequestContext, id, action, actor, req.body, session)));
    res.json({ status: record.status, finalFee: record.finalFee, paymentStatus: record.paymentStatus });
  });
}



