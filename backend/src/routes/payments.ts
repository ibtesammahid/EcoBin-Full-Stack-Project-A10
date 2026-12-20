import { pagination, listResult, direction as sortDirection } from "../http/list.js";
import { Router } from "express";
import type { Filter, WithId } from "mongodb";
import { authenticate, authenticatedUserId, requireRole } from "../auth/jwt.js";
import { connectDatabase } from "../db.js";
import { paymentStatuses, type Payment } from "../domain.js";
import { InputError } from "../http/errors.js";
import { businessId, enumValue, objectFields } from "../http/validation.js";
import { checkout, missing } from "../payments/checkout.js";

function summary(p: WithId<Payment>) {
  return {
    id: p._id,
    requestId: p.requestId,
    requestNumber: p.requestNumber ?? String(p.requestId),
    transactionId: p.gatewayTransactionId ?? null,
    method: p.paymentMethod ?? null,
    amount: p.amount,
    currency: p.currency,
    date: p.paidAt ?? p.createdAt,
    status: p.status,
    outcome: p.gatewayOutcome ?? null,
  };
}

export const paymentsRouter = Router();
paymentsRouter.use(authenticate, requireRole("CUSTOMER"), (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
paymentsRouter.post("/initiate", async (req, res) => {
  const body = objectFields(req.body, ["requestId"]);
  const { payment, url } = await checkout.initiate(
    businessId(body.requestId, "requestId"),
    authenticatedUserId(req),
  );
  res.json({ payment: summary(payment), attemptId: payment.transactionId, url });
});
paymentsRouter.post("/verify", async (req, res) => {
  const { sessionId } = objectFields(req.body, ["sessionId"]);
  if (typeof sessionId !== "string" || !/^cs_test_[a-zA-Z0-9]{1,200}$/.test(sessionId))
    throw new InputError("sessionId", "Invalid test checkout session.");
  res.json({ payment: summary(await checkout.verify(sessionId, authenticatedUserId(req))) });
});
paymentsRouter.post("/cancel", async (req, res) => {
  const { requestId, attemptId } = objectFields(req.body, ["requestId", "attemptId"]);
  const id = businessId(requestId, "requestId");
  if (attemptId !== undefined && (typeof attemptId !== "string" || attemptId.length > 100))
    throw new InputError("attemptId", "Invalid attempt.");
  const {
    collections: { payments },
  } = await connectDatabase();
  const record = await payments.findOne(
    {
      requestId: id,
      customerId: authenticatedUserId(req),
      ...(typeof attemptId === "string" && { transactionId: attemptId }),
    },
    { sort: { createdAt: -1 } },
  );
  if (!record) throw missing();
  // A copied or stale return URL without a bound attempt may observe, but cannot expire a newer checkout.
  const result = await checkout.reconcile(record, record.transactionId === attemptId);
  res.json({ payment: summary(result.payment) });
});
paymentsRouter.get("/my", async (req, res) => {
  const customerId = authenticatedUserId(req);
  const { q = "", status } = req.query;
  if (typeof q !== "string" || q.length > 100) throw new InputError("q", "Search up to 100 characters.");
  const { page, pageSize } = pagination(req.query);
  const order = sortDirection(req.query.sort);
  const filter: Filter<Payment> = { customerId };
  if (status !== undefined) filter.status = enumValue(status, "status", paymentStatuses);
  if (q.trim()) {
    const search = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ requestNumber: search }, { gatewayTransactionId: search }];
  }
  await checkout.sweep({ customerId }, 10);
  const {
    collections: { payments },
  } = await connectDatabase();
  const [rows, total, paid] = await Promise.all([
    payments
      .find(filter)
      .sort({ createdAt: order, _id: order })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .toArray(),
    payments.countDocuments(filter),
    payments
      .aggregate<{ minor: number }>([
        {
          $match: {
            customerId,
            status: "PAID",
            currency: "bdt",
            gatewayOutcome: "VERIFIED",
            gatewayTransactionId: { $type: "string" },
          },
        },
        { $group: { _id: null, minor: { $sum: "$amountMinor" } } },
      ])
      .toArray(),
  ]);
  const data = rows.map(summary);
  res.json({ payments: data, ...listResult(data, page, pageSize, total), totalPaid: (paid[0]?.minor ?? 0) / 100 });
});
paymentsRouter.get("/:id", async (req, res) => {
  const {
    collections: { payments },
  } = await connectDatabase();
  const record = await payments.findOne({
    _id: businessId(req.params.id, "id"),
    customerId: authenticatedUserId(req),
  });
  if (!record) throw missing();
  await checkout.sweep({ _id: record._id }, 1);
  const updated = (await payments.findOne({ _id: record._id, customerId: record.customerId })) ?? record;
  const {
    collections: { collectionRequests },
  } = await connectDatabase();
  const eligible = await collectionRequests.findOne(
    {
      _id: record.requestId,
      customerId: record.customerId,
      status: "AWAITING_PAYMENT",
      paymentStatus: { $ne: "PAID" },
    },
    { projection: { _id: 1 } },
  );
  res.json({ payment: { ...summary(updated), canRetry: !!eligible } });
});
