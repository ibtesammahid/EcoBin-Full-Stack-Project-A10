import { Router } from "express";
import { authenticate, authenticatedUserId, requireRole } from "../auth/jwt.js";
import { connectDatabase } from "../db.js";
import { requestStatuses } from "../domain.js";

const collectedStages = ["COLLECTED", "AWAITING_PAYMENT", "PAID", "COMPLETED"] as const;
const DHAKA = "Asia/Dhaka";

export const dashboardRouter = Router();

const customerRouter = Router();
customerRouter.use("/customer", authenticate, requireRole("CUSTOMER"), (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

customerRouter.get("/customer", async (req, res) => {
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

const operatorRouter = Router();
operatorRouter.use("/operator", authenticate, requireRole("OPERATOR"), (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

operatorRouter.get("/operator", async (req, res) => {
  const operatorId = authenticatedUserId(req);
  const { collections } = await connectDatabase();
  const requests = collections.collectionRequests;

  const assignedMatch = { operatorId };
  const collectedMatch = { operatorId, status: { $in: [...collectedStages] } };

  const [assignedTotal, newApproved, scheduled, collectedCount, completed, collectionsOverTime, categoryShare, weightTrend, upcomingPickups, newAssignments, pendingRecycling] = await Promise.all([
    requests.countDocuments(assignedMatch),
    requests.countDocuments({ operatorId, status: "APPROVED" }),
    requests.countDocuments({ operatorId, status: "SCHEDULED" }),
    requests.countDocuments(collectedMatch),
    requests.countDocuments({ operatorId, status: "COMPLETED" }),
    requests.aggregate<{ date: string; count: number }>([
      { $match: collectedMatch },
      { $addFields: { collectedDate: { $ifNull: ["$collection.collectedAt", "$updatedAt"] } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$collectedDate", timezone: DHAKA } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, date: "$_id", count: 1 } },
    ]).toArray(),
    requests.aggregate<{ name: string; kg: number }>([
      { $match: collectedMatch },
      { $unwind: "$items" },
      { $match: { "items.actualWeight": { $type: "number" } } },
      { $group: { _id: "$items.categoryName", kg: { $sum: "$items.actualWeight" } } },
      { $sort: { kg: -1 } },
      { $project: { _id: 0, name: "$_id", kg: { $round: ["$kg", 3] } } },
    ]).toArray(),
    requests.aggregate<{ date: string; kg: number }>([
      { $match: collectedMatch },
      { $addFields: { collectedDate: { $ifNull: ["$collection.collectedAt", "$updatedAt"] } } },
      { $unwind: "$items" },
      { $match: { "items.actualWeight": { $type: "number" } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$collectedDate", timezone: DHAKA } }, kg: { $sum: "$items.actualWeight" } } },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, date: "$_id", kg: { $round: ["$kg", 3] } } },
    ]).toArray(),
    requests.find(
      { operatorId, status: "SCHEDULED" },
      { projection: { requestNumber: 1, "pickup.address": 1, "pickup.areaName": 1, schedule: 1 } },
    ).sort({ "schedule.confirmedDate": 1, "schedule.timeSlot": 1, _id: 1 }).limit(5).toArray(),
    requests.find(
      { operatorId, status: "APPROVED" },
      { projection: { requestNumber: 1, createdAt: 1, "pickup.areaName": 1, "pickup.preferredDate": 1, "pickup.preferredTimeSlot": 1 } },
    ).sort({ createdAt: -1, _id: -1 }).limit(5).toArray(),
    requests.find(
      { operatorId, status: "PAID", paymentStatus: "PAID", verifiedTransactionId: { $type: "string" }, items: { $elemMatch: { processingStatus: "PENDING" } } },
      { projection: { requestNumber: 1, paidAt: 1, updatedAt: 1, items: 1 } },
    ).sort({ paidAt: 1, _id: 1 }).limit(5).toArray(),
  ]);

  res.json({
    totals: { assignedTotal, newApproved, scheduled, collectedCount, completed },
    collectionsOverTime,
    categoryShare,
    weightTrend,
    upcomingPickups: upcomingPickups.map((r) => ({
      _id: r._id,
      requestNumber: r.requestNumber,
      address: r.pickup?.address ?? "",
      areaName: r.pickup?.areaName ?? "",
      confirmedDate: r.schedule?.confirmedDate ?? "",
      timeSlot: r.schedule?.timeSlot ?? "",
    })),
    newAssignments: newAssignments.map((r) => ({
      _id: r._id,
      requestNumber: r.requestNumber,
      createdAt: r.createdAt,
      areaName: r.pickup?.areaName ?? "",
      preferredDate: r.pickup?.preferredDate ?? "",
      preferredTimeSlot: r.pickup?.preferredTimeSlot ?? "",
    })),
    pendingRecycling: pendingRecycling.map((r) => ({
      _id: r._id,
      requestNumber: r.requestNumber,
      paidAt: r.paidAt ?? r.updatedAt,
      pendingItems: (r.items ?? []).filter((i) => i.processingStatus === "PENDING").length,
    })),
  });
});

const adminRouter = Router();
adminRouter.use("/admin", authenticate, requireRole("ADMIN"), (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

adminRouter.get("/admin", async (_req, res) => {
  const { db, collections } = await connectDatabase();
  const users = db.collection("user");
  const requests = collections.collectionRequests;
  const payments = collections.payments;

  const [customers, operators, totalRequests, requested, scheduled, completed, collectedKgRows, recycledKgRows, revenueRows] = await Promise.all([
    users.countDocuments({ role: "CUSTOMER" }),
    users.countDocuments({ role: "OPERATOR" }),
    requests.countDocuments({}),
    requests.countDocuments({ status: "REQUESTED" }),
    requests.countDocuments({ status: "SCHEDULED" }),
    requests.countDocuments({ status: "COMPLETED" }),
    requests.aggregate<{ totalKg: number }>([
      { $match: { status: { $in: [...collectedStages] } } },
      { $unwind: "$items" },
      { $match: { "items.actualWeight": { $type: "number" } } },
      { $group: { _id: null, totalKg: { $sum: "$items.actualWeight" } } },
    ]).toArray(),
    requests.aggregate<{ totalKg: number }>([
      { $unwind: "$items" },
      { $match: { "items.processingStatus": "PROCESSED", "items.recycling.recyclableWeight": { $type: "number" } } },
      { $group: { _id: null, totalKg: { $sum: "$items.recycling.recyclableWeight" } } },
    ]).toArray(),
    payments.aggregate<{ minor: number }>([
      { $match: { status: "PAID", currency: "bdt", gatewayOutcome: "VERIFIED", gatewayTransactionId: { $type: "string" } } },
      { $group: { _id: null, minor: { $sum: "$amountMinor" } } },
    ]).toArray(),
  ]);

  res.json({
    totals: {
      customers,
      operators,
      totalRequests,
      requested,
      scheduled,
      completed,
      collectedKg: Math.round((collectedKgRows[0]?.totalKg ?? 0) * 1000) / 1000,
      recycledKg: Math.round((recycledKgRows[0]?.totalKg ?? 0) * 1000) / 1000,
      verifiedRevenue: (revenueRows[0]?.minor ?? 0) / 100,
    },
  });
});

adminRouter.get("/admin/analytics", async (_req, res) => {
  const { collections } = await connectDatabase();
  const requests = collections.collectionRequests;
  const payments = collections.payments;

  const [monthlyRequests, monthlyCollectedKg, monthlyRevenue, categoryKg, recycledVsNon, statusBreakdown, areaTotals, centerPerformance] = await Promise.all([
    requests.aggregate<{ month: string; count: number }>([
      { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt", timezone: DHAKA } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, month: "$_id", count: 1 } },
    ]).toArray(),
    requests.aggregate<{ month: string; kg: number }>([
      { $match: { status: { $in: [...collectedStages] } } },
      { $addFields: { collectedDate: { $ifNull: ["$collection.collectedAt", "$updatedAt"] } } },
      { $unwind: "$items" },
      { $match: { "items.actualWeight": { $type: "number" } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$collectedDate", timezone: DHAKA } }, kg: { $sum: "$items.actualWeight" } } },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, month: "$_id", kg: { $round: ["$kg", 3] } } },
    ]).toArray(),
    payments.aggregate<{ month: string; revenue: number }>([
      { $match: { status: "PAID", currency: "bdt", gatewayOutcome: "VERIFIED", gatewayTransactionId: { $type: "string" }, paidAt: { $type: "date" } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$paidAt", timezone: DHAKA } }, minor: { $sum: "$amountMinor" } } },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, month: "$_id", revenue: { $divide: ["$minor", 100] } } },
    ]).toArray(),
    requests.aggregate<{ name: string; kg: number }>([
      { $match: { status: { $in: [...collectedStages] } } },
      { $unwind: "$items" },
      { $match: { "items.actualWeight": { $type: "number" } } },
      { $group: { _id: "$items.categoryName", kg: { $sum: "$items.actualWeight" } } },
      { $sort: { kg: -1 } },
      { $project: { _id: 0, name: "$_id", kg: { $round: ["$kg", 3] } } },
    ]).toArray(),
    requests.aggregate<{ recycledKg: number; nonRecyclableKg: number }>([
      { $unwind: "$items" },
      { $match: { "items.processingStatus": "PROCESSED" } },
      { $group: { _id: null, recycledKg: { $sum: "$items.recycling.recyclableWeight" }, nonRecyclableKg: { $sum: "$items.recycling.nonRecyclableWeight" } } },
      { $project: { _id: 0, recycledKg: { $round: ["$recycledKg", 3] }, nonRecyclableKg: { $round: ["$nonRecyclableKg", 3] } } },
    ]).toArray(),
    requests.aggregate<{ status: string; count: number }>([
      { $group: { _id: "$status", count: { $sum: 1 } } },
      { $project: { _id: 0, status: "$_id", count: 1 } },
    ]).toArray(),
    requests.aggregate<{ area: string; requests: number; collectedKg: number }>([
      {
        $group: {
          _id: "$pickup.areaName",
          requests: { $sum: 1 },
          collectedKg: {
            $sum: {
              $cond: [
                { $in: ["$status", [...collectedStages]] },
                { $sum: { $map: { input: "$items", as: "i", in: { $ifNull: ["$$i.actualWeight", 0] } } } },
                0,
              ],
            },
          },
        },
      },
      { $sort: { requests: -1, _id: 1 } },
      { $project: { _id: 0, area: "$_id", requests: 1, collectedKg: { $round: ["$collectedKg", 3] } } },
    ]).toArray(),
    requests.aggregate<{ name: string; processedItems: number; recycledKg: number; nonRecyclableKg: number }>([
      { $unwind: "$items" },
      { $match: { "items.processingStatus": "PROCESSED", "items.recycling.recyclingCenterName": { $type: "string" } } },
      {
        $group: {
          _id: "$items.recycling.recyclingCenterName",
          processedItems: { $sum: 1 },
          recycledKg: { $sum: "$items.recycling.recyclableWeight" },
          nonRecyclableKg: { $sum: "$items.recycling.nonRecyclableWeight" },
        },
      },
      { $sort: { recycledKg: -1 } },
      { $project: { _id: 0, name: "$_id", processedItems: 1, recycledKg: { $round: ["$recycledKg", 3] }, nonRecyclableKg: { $round: ["$nonRecyclableKg", 3] } } },
    ]).toArray(),
  ]);

  const statusCounts = requestStatuses.map((status) => ({ status, count: statusBreakdown.find((r) => r.status === status)?.count ?? 0 }));
  const recycled = recycledVsNon[0] ?? { recycledKg: 0, nonRecyclableKg: 0 };

  res.json({
    monthlyRequests,
    monthlyCollectedKg,
    monthlyRevenue,
    categoryKg,
    recycledVsNonRecyclable: [
      { name: "Recycled", kg: recycled.recycledKg },
      { name: "Non-recyclable", kg: recycled.nonRecyclableKg },
    ],
    statusBreakdown: statusCounts,
    areaTotals,
    centerPerformance,
  });
});

dashboardRouter.use(customerRouter);
dashboardRouter.use(operatorRouter);
dashboardRouter.use(adminRouter);
