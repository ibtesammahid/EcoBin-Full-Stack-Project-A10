import { createHash } from "node:crypto";
import { Router } from "express";
import { cloudinaryImageUrl } from "../cloudinary.js";
import { MongoServerError, type ObjectId } from "mongodb";
import { authenticate, authenticatedUserId, requireRole, userIdFilter } from "../auth/jwt.js";
import { connectDatabase } from "../db.js";
import { businessId, objectFields } from "../http/validation.js";
import { InputError } from "../http/errors.js";
import { createNotificationWriter } from "../notifications/notification-service.js";
import type { Category, RequestItem } from "../domain.js";

function text(value: unknown, field: string, required = false) {
  if (value === undefined && !required) return "";
  if (typeof value !== "string" || value.length > 1000 || (required && !value.trim())) throw new InputError(field, "Enter valid text (up to 1000 characters).");
  return value.trim();
}

export function parsePickup(input: unknown) {
  const body = objectFields(input, ["submissionId", "items", "pickup"]);
  if (typeof body.submissionId !== "string" || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(body.submissionId)) throw new InputError("submissionId", "Invalid submission identifier.");
  if (!Array.isArray(body.items) || !body.items.length) throw new InputError("items", "Select at least one category.");
  const items = body.items.map(row => {
    const item = objectFields(row, ["categoryId", "estimatedWeight", "description", "image"]);
    const categoryId = businessId(item.categoryId, "categoryId");
    const estimatedWeight = item.estimatedWeight;
    if (typeof estimatedWeight !== "number" || !Number.isFinite(estimatedWeight) || estimatedWeight <= 0) throw new InputError("estimatedWeight", "Weight must be positive.");
    const image = text(item.image, "image");
    if (image && !cloudinaryImageUrl(image)) throw new InputError("image", "Choose a waste image uploaded to Cloudinary.");
    return { categoryId, estimatedWeight, description: text(item.description, "description"), ...(image && { image }) };
  });
  if (new Set(items.map(item => String(item.categoryId))).size !== items.length) throw new InputError("items", "Choose each category once.");
  const pickup = objectFields(body.pickup, ["areaId", "address", "preferredDate", "preferredTimeSlot", "instructions"]);
  const preferredDate = text(pickup.preferredDate, "preferredDate", true);
  const date = new Date(preferredDate);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(preferredDate) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0,10) !== preferredDate) throw new InputError("preferredDate", "Enter a valid date.");
  const preferredTimeSlot = text(pickup.preferredTimeSlot, "preferredTimeSlot", true);
  if (!["Morning", "Afternoon", "Evening"].includes(preferredTimeSlot)) throw new InputError("preferredTimeSlot", "Choose a pickup slot.");
  return { submissionId: body.submissionId, items, pickup: { areaId: businessId(pickup.areaId, "areaId"), address: text(pickup.address, "address", true), preferredDate, preferredTimeSlot, instructions: text(pickup.instructions, "instructions") } };
}

export function priceItems(input: ReturnType<typeof parsePickup>["items"], categories: (Category & { _id: ObjectId })[]) {
  const catalog = new Map(categories.filter(c => c.isActive).map(c => [String(c._id), c]));
  let cents = 0;
  const items: RequestItem[] = input.map(item => {
    const category = catalog.get(String(item.categoryId));
    if (!category) throw new InputError("items", "A selected category is no longer available.");
    cents += Math.round(category.pricePerKg * item.estimatedWeight * 100);
    if (!Number.isSafeInteger(cents)) throw new InputError("estimatedWeight", "The estimated amount is too large.");
    return { ...item, categoryName: category.name, pricePerKg: category.pricePerKg, processingStatus: "PENDING" };
  });
  return { items, estimatedFee: cents / 100 };
}

export async function submitPickup(customerId: string, input: ReturnType<typeof parsePickup>) {
  const { collections, db, client } = await connectDatabase();
  const digest = createHash("sha256").update(JSON.stringify([customerId, input])).digest("hex");
  const requestNumber = `ECO-${digest.slice(0, 24).toUpperCase()}`;
  const filter = { customerId, requestNumber };
  const session = client.startSession();
  try {
    return await session.withTransaction(async () => {
      const prior = await collections.collectionRequests.findOne(filter, { session });
      if (prior) return { requestNumber, estimatedFee: prior.estimatedFee };
      if (input.pickup.preferredDate <= new Date().toISOString().slice(0,10)) throw new InputError("preferredDate", "Choose a future date.");
      const users = db.collection<{ _id: string | ObjectId; name: string; phone: string; role?: unknown; isActive?: unknown }>("user");
      const customer = await users.findOne({ ...userIdFilter(customerId), role: "CUSTOMER", isActive: true }, { session });
      if (!customer) throw new InputError("customer", "Customer unavailable.");
      const area = await collections.areas.findOne({ _id: input.pickup.areaId, isActive: true }, { session });
      if (!area) throw new InputError("areaId", "The selected area is no longer available.");
      const categories = await collections.categories.find({ _id: { $in: input.items.map(i => i.categoryId) }, isActive: true }, { session }).toArray();
      const priced = priceItems(input.items, categories);
      const now = new Date();
      const { insertedId } = await collections.collectionRequests.insertOne({
        ...filter, customerName: customer.name, customerPhone: customer.phone, ...priced,
        pickup: { ...input.pickup, areaName: area.name, areaCity: area.city },
        status: "REQUESTED", paymentStatus: "UNPAID", createdAt: now, updatedAt: now,
        statusHistory: [{ status: "REQUESTED", changedBy: customerId, changedAt: now }],
      }, { session });
      const admins = await users.find({ role: "ADMIN", isActive: true }, { projection: { _id: 1 }, session }).toArray();
      await createNotificationWriter(collections.notifications)({ userIds: admins.map(a => String(a._id)), requestId: insertedId, title: "Pickup requested", message: `New pickup request ${requestNumber}.` }, session);
      return { requestNumber, estimatedFee: priced.estimatedFee };
    });
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      const prior = await collections.collectionRequests.findOne(filter);
      if (prior) return { requestNumber, estimatedFee: prior.estimatedFee };
    }
    throw error;
  } finally { await session.endSession(); }
}

export const pickupRouter = Router();
pickupRouter.post("/", authenticate, requireRole("CUSTOMER"), async (req, res) => {
  res.status(201).json(await submitPickup(authenticatedUserId(req), parsePickup(req.body)));
});
