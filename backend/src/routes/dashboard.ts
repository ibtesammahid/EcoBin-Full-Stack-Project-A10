import { Router } from "express";
import { authenticate, authenticatedUserId, requireRole } from "../auth/jwt.js";
import { connectDatabase } from "../db.js";
import { requestStatuses } from "../domain.js";

const collectedStages = ["COLLECTED", "AWAITING_PAYMENT", "PAID", "COMPLETED"] as const;

export const dashboardRouter = Router();
dashboardRouter.use(authenticate, requireRole("CUSTOMER"), (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

dashboardRouter.get("/customer", async (req, res) => {
  const customerId = authenticatedUserId(req);
  const { collections } = await connectDatabase();
  const requests = collections.collectionRequests;
  const payments = collections.payments;

  const [totalRequests, requested, scheduled, completed, statusOverview, collectedKgRows, paidRows, recentRequests, reminders] = await Promise.all([
    requests.countDocuments({ customerId }),
    requests.countDocuments({ customerId, status: "REQUESTED" }),
    requests.countDocuments({ customerId, status: "SCHEDULED" }),
    requests.countDocuments({ customerId, status: "COMPLETED" }),
    requests.aggregate<{ _id: string; count: number }>([
      { $match: { customerId } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]).toArray(),
    requests.aggregate<{ totalKg: number }>([
      { $match: { customerId, status: { $in: [...collectedStages] } } },
      { $unwind: "$items" },
      { $match: { "items.actualWeight": { $type: "number" } } },
      { $group: { _id: null, totalKg: { $sum: "$items.actualWeight" } } },
    ]).toArray(),
    payments.aggregate<{ minor: number }>([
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
    ]).toArray(),
    requests.find(
      { customerId },
      { projection: { requestNumber: 1, createdAt: 1, status: 1, paymentStatus: 1, estimatedFee: 1, finalFee: 1, "items.categoryName": 1 } },
    ).sort({ createdAt: -1, _id: -1 }).limit(5).toArray(),
    requests.find(
      { customerId, status: "AWAITING_PAYMENT", paymentStatus: { $ne: "PAID" } },
      { projection: { requestNumber: 1, finalFee: 1, updatedAt: 1 } },
    ).sort({ updatedAt: -1, _id: -1 }).limit(5).toArray(),
  ]);

  const counts = new Map(statusOverview.map((row) => [row._id, row.count]));
  const statusCounts = requestStatuses.map((status) => ({ status, count: counts.get(status) ?? 0 })).filter((row) => row.count > 0);

  res.json({
    totals: {
      totalRequests,
      requested,
      scheduled,
      completed,
      collectedKg: Math.round((collectedKgRows[0]?.totalKg ?? 0) * 1000) / 1000,
      totalPaid: (paidRows[0]?.minor ?? 0) / 100,
    },
    recentRequests,
    statusOverview: statusCounts,
    reminders,
  });
});
