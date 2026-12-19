import { Router } from "express";
import type { Filter } from "mongodb";
import { authenticate, authenticatedUserId, requireRole, userIdFilter } from "../auth/jwt.js";
import { connectDatabase } from "../db.js";
import { businessId, enumValue, objectFields } from "../http/validation.js";
import { positiveInteger } from "../categories/validation.js";
import { InputError, HttpError } from "../http/errors.js";
import { liveRequestContext } from "../requests/context.js";
import { transitionCollectionRequest } from "../requests/transitions.js";
import { requestStatuses, paymentStatuses, type CollectionRequest } from "../domain.js";

export const adminRequestsRouter = Router();
adminRequestsRouter.use(authenticate, requireRole("ADMIN"), (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

// GET /api/admin/requests - List with search/filter/sort/paginate
adminRequestsRouter.get("/", async (req, res) => {
  const { q = "", status, paymentStatus, sort = "newest", page = "1", pageSize = "20" } = req.query;

  if (typeof q !== "string" || q.length > 100) {
    throw new InputError("q", "Enter a request number of up to 100 characters.");
  }

  const filter: Filter<CollectionRequest> = {};

  if (q.trim()) {
    const searchRegex = q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { requestNumber: { $regex: searchRegex, $options: "i" } },
      { customerName: { $regex: searchRegex, $options: "i" } }
    ];
  }

  if (status !== undefined) filter.status = enumValue(status, "status", requestStatuses);
  if (paymentStatus !== undefined) filter.paymentStatus = enumValue(paymentStatus, "paymentStatus", paymentStatuses);

  const direction = enumValue(sort, "sort", ["newest", "oldest"]) === "oldest" ? 1 : -1;
  const pageNum = positiveInteger(page, "page", 1, 1000000);
  const pageSizeNum = positiveInteger(pageSize, "pageSize", 10, 50);

  const { collections } = await connectDatabase();
  const [requests, total] = await Promise.all([
    collections.collectionRequests.find(filter, { projection: { requestNumber: 1, customerName: 1, status: 1, paymentStatus: 1, createdAt: 1, estimatedFee: 1, finalFee: 1, "items.categoryName": 1 } })
      .sort({ createdAt: direction, _id: direction })
      .skip((pageNum - 1) * pageSizeNum)
      .limit(pageSizeNum)
      .toArray(),
    collections.collectionRequests.countDocuments(filter)
  ]);

  res.json({ requests, total, page: pageNum, pageSize: pageSizeNum });
});

// GET /api/admin/requests/:id - Detail view
adminRequestsRouter.get("/:id", async (req, res) => {
  const id = businessId(req.params.id, "id");
  const { collections, users } = await liveRequestContext();

  const record = await collections.collectionRequests.findOne({ _id: id });
  if (!record) {
    throw new HttpError(404, "NOT_FOUND", "Collection request not found.");
  }

  let operatorName: string | null = null;
  if (record.operatorId) {
    const operator = await users.findOne<{ name: string }>(userIdFilter(record.operatorId), { projection: { name: 1 } });
    operatorName = operator?.name ?? null;
  }

  res.json({ ...record, operatorName });
});

adminRequestsRouter.patch("/:id", async (req, res) => {
  const id = businessId(req.params.id, "id");
  const actor = { id: authenticatedUserId(req), role: "ADMIN" } as const;
  const { action, ...input } = objectFields(req.body, ["action", "operatorId", "reason"]);
  const actions = { approve: "APPROVE", reject: "REJECT", cancel: "CANCEL", reassign: "REASSIGN" } as const;
  const name = enumValue(action, "action", ["approve", "reject", "cancel", "reassign"] as const);
  const { client } = await connectDatabase();
  const record = await client.withSession(session => session.withTransaction(() =>
    transitionCollectionRequest(liveRequestContext, id, actions[name], actor, input, session)));
  res.json({ status: record.status });
});
