import { pagination, listResult, direction as sortDirection } from "../http/list.js";
import { Router, type RequestHandler } from "express";
import type { ObjectId, WithId } from "mongodb";
import { authenticate, authenticatedUserId, requireRole } from "../auth/jwt.js";
import { connectDatabase } from "../db.js";
import type { CollectionRequest, RequestItem } from "../domain.js";
import { HttpError, InputError } from "../http/errors.js";
import { categorySearch } from "../categories/validation.js";
import { businessId, enumValue, objectFields } from "../http/validation.js";
import { liveRequestContext } from "../requests/context.js";
import { transitionCollectionRequest } from "../requests/transitions.js";

function verifiedWork(operatorId: string, id?: ObjectId) {
  return [
    {
      $match: {
        operatorId,
        status: "PAID",
        paymentStatus: "PAID",
        verifiedTransactionId: { $type: "string" },
        ...(id && { _id: id }),
      },
    },
    {
      $lookup: {
        from: "payments",
        localField: "_id",
        foreignField: "requestId",
        let: { owner: "$customerId", transaction: "$verifiedTransactionId" },
        pipeline: [
          {
            $match: {
              status: "PAID",
              gatewayOutcome: "VERIFIED",
              $expr: {
                $and: [
                  { $eq: ["$customerId", "$$owner"] },
                  { $eq: ["$gatewayTransactionId", "$$transaction"] },
                ],
              },
            },
          },
          { $project: { _id: 1 } },
        ],
        as: "verifiedPayment",
      },
    },
    { $match: { "verifiedPayment.0": { $exists: true } } },
    { $project: { requestNumber: 1, customerName: 1, items: 1, paidAt: 1 } },
  ];
}

export function grams(value: unknown, field: string) {
  if (typeof value !== "number" || value < 0)
    throw new InputError(field, "Enter a nonnegative weight in kg.");
  const result = Math.round(value * 1000);
  if (!Number.isSafeInteger(result) || result / 1000 !== value)
    throw new InputError(field, "Enter a weight in whole grams (up to three decimal places in kg).");
  return result;
}

export const recyclingRouter = Router();
const guard: RequestHandler[] = [
  authenticate,
  requireRole("OPERATOR"),
  (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  },
];
recyclingRouter.get("/recycling", ...guard, async (req, res) => {
  const { page, pageSize } = pagination(req.query);
  const order = sortDirection(req.query.sort, "oldest", "newest", "oldest");
  const search = categorySearch(req.query.q);
  const progress = req.query.status === undefined ? undefined : enumValue(req.query.status, "status", ["PENDING", "PROCESSED"]);
  const pipeline = verifiedWork(authenticatedUserId(req));
  const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  const { collections } = await connectDatabase();
  const [result] = await collections.collectionRequests.aggregate<{ data: CollectionRequest[]; count: { total: number }[] }>([
    ...pipeline.slice(0, 1),
    ...(search ? [{ $match: { $or: [{ requestNumber: regex }, { customerName: regex }] } }] : []),
    ...(progress ? [{ $match: { "items.processingStatus": progress === "PENDING" ? "PENDING" : { $ne: "PENDING" } } }] : []),
    ...pipeline.slice(1),
    { $facet: {
      data: [{ $sort: { paidAt: order, _id: order } }, { $skip: (page - 1) * pageSize }, { $limit: pageSize }],
      count: [{ $count: "total" }],
    } },
  ]).toArray();
  const data = result?.data ?? [];
  res.json({ requests: data, ...listResult(data, page, pageSize, result?.count[0]?.total ?? 0) });
});

for (const action of ["recycling/:itemId", "complete"] as const) {
  recyclingRouter.patch(`/requests/:id/${action}`, ...guard, async (req, res) => {
    const requestId = businessId(req.params.id, "id");
    const operatorId = authenticatedUserId(req);
    const { client, collections } = await connectDatabase();
    await client.withSession((session) =>
      session.withTransaction(async () => {
        const requests = collections.collectionRequests;
        const record = await requests
          .aggregate<WithId<CollectionRequest>>(verifiedWork(operatorId, requestId), { session })
          .next();
        if (!record) {
          if (
            !(await requests.findOne({ _id: requestId, operatorId }, { session, projection: { _id: 1 } }))
          ) {
            throw new HttpError(404, "NOT_FOUND", "Assigned request not found.");
          }
          throw new HttpError(409, "INVALID_STATE", "This request is not eligible for recycling.");
        }
        if (action === "complete") {
          await transitionCollectionRequest(
            liveRequestContext,
            requestId,
            "COMPLETE",
            { id: operatorId, role: "OPERATOR" },
            req.body ?? {},
            session,
          );
          return;
        }
        const categoryId = businessId(req.params.itemId, "itemId");
        const item = record.items.find((row) => row.categoryId.equals(categoryId));
        if (!item) throw new HttpError(404, "NOT_FOUND", "Request item not found.");
        if (item.processingStatus !== "PENDING")
          throw new HttpError(409, "ALREADY_PROCESSED", "This item has already been processed.");
        const body = objectFields(req.body, [
          "recyclableWeight",
          "nonRecyclableWeight",
          "recyclingCenterId",
          "notes",
        ]);
        const recyclable = grams(body.recyclableWeight, "recyclableWeight");
        const residual = grams(body.nonRecyclableWeight, "nonRecyclableWeight");
        if (recyclable + residual !== grams(item.actualWeight, "actualWeight"))
          throw new InputError("recyclableWeight", "The two weights must add up to the collected weight.");
        const now = new Date();
        const recycling: NonNullable<RequestItem["recycling"]> = {
          recyclableWeight: recyclable / 1000,
          nonRecyclableWeight: residual / 1000,
          processedAt: now,
        };
        if (body.notes !== undefined) {
          if (typeof body.notes !== "string" || body.notes.trim().length > 500)
            throw new InputError("notes", "Notes must be at most 500 characters.");
          if (body.notes.trim()) recycling.notes = body.notes.trim();
        }
        if (body.recyclingCenterId !== undefined) {
          const centerId = businessId(body.recyclingCenterId, "recyclingCenterId");
          const center = await collections.recyclingCenters.findOne(
            { _id: centerId, isActive: true },
            { session },
          );
          if (!center) throw new InputError("recyclingCenterId", "Select an active recycling center.");
          recycling.recyclingCenterId = centerId;
          recycling.recyclingCenterName = center.name;
        }
        const saved = await requests.updateOne(
          {
            _id: requestId,
            operatorId,
            status: "PAID",
            paymentStatus: "PAID",
            items: {
              $elemMatch: {
                categoryId,
                processingStatus: "PENDING",
                actualWeight: (recyclable + residual) / 1000,
              },
            },
          },
          {
            $set: { "items.$.processingStatus": "PROCESSED", "items.$.recycling": recycling, updatedAt: now },
          },
          { session },
        );
        if (!saved.modifiedCount)
          throw new HttpError(409, "CONFLICT", "The item changed. Refresh and try again.");
      }),
    );
    res.json({ status: action === "complete" ? "COMPLETED" : "PROCESSED" });
  });
}
