import { ObjectId, type ClientSession, type Filter, type UpdateFilter } from "mongodb";
import type {
  CollectionRequest,
  RequestCollection,
  RequestStatus,
  Role,
  StatusChange,
  UserId,
} from "../domain.js";
import { HttpError, InputError } from "../http/errors.js";
import { cloudinaryImageUrl } from "../cloudinary.js";
import { businessId, enumValue, objectFields } from "../http/validation.js";
import { activeRoleIds, createNotificationWriter } from "../notifications/notification-service.js";
import type { RequestContext, RequestContextProvider, RequestActor } from "./context.js";

export const requestTransitionActions = [
  "APPROVE", "REASSIGN", "REJECT", "CANCEL", "SCHEDULE", "COLLECT",
  "CONFIRM_FEE", "MARK_PAID", "COMPLETE",
] as const;
export type RequestAction = typeof requestTransitionActions[number];

interface TransitionRule {
  from: readonly RequestStatus[];
  to: RequestStatus;
  roles: readonly Role[];
  scope: "ANY" | "OWNER_OR_ANY_ADMIN" | "ASSIGNED";
}

// MARK_PAID is the foundation hook for a verified payment service; it must never
// be driven by an untrusted client amount.
export const requestTransitionRules: Record<RequestAction, TransitionRule> = {
  APPROVE: { from: ["REQUESTED"], to: "APPROVED", roles: ["ADMIN"], scope: "ANY" },
  REASSIGN: { from: ["APPROVED", "SCHEDULED"], to: "APPROVED", roles: ["ADMIN"], scope: "ANY" },
  REJECT: { from: ["REQUESTED", "APPROVED", "SCHEDULED"], to: "REJECTED", roles: ["ADMIN"], scope: "ANY" },
  CANCEL: { from: ["REQUESTED", "APPROVED", "SCHEDULED"], to: "CANCELLED", roles: ["CUSTOMER", "ADMIN"], scope: "OWNER_OR_ANY_ADMIN" },
  SCHEDULE: { from: ["APPROVED"], to: "SCHEDULED", roles: ["OPERATOR"], scope: "ASSIGNED" },
  COLLECT: { from: ["SCHEDULED"], to: "COLLECTED", roles: ["OPERATOR"], scope: "ASSIGNED" },
  CONFIRM_FEE: { from: ["COLLECTED"], to: "AWAITING_PAYMENT", roles: ["OPERATOR"], scope: "ASSIGNED" },
  MARK_PAID: { from: ["AWAITING_PAYMENT"], to: "PAID", roles: ["ADMIN"], scope: "ANY" },
  COMPLETE: { from: ["PAID"], to: "COMPLETED", roles: ["OPERATOR"], scope: "ASSIGNED" },
};

export interface WeightUpdate {
  categoryId: ObjectId;
  actualWeight: number;
}

export interface TransitionInput {
  operatorId?: UserId;
  reason?: string;
  confirmedDate?: string;
  timeSlot?: string;
  proofImage?: string;
  notes?: string;
  items?: WeightUpdate[];
  transactionId?: string;
}

const allowedFields: Record<RequestAction, readonly string[]> = {
  APPROVE: ["operatorId"],
  REASSIGN: ["operatorId"],
  REJECT: ["reason"],
  CANCEL: ["reason"],
  SCHEDULE: ["confirmedDate", "timeSlot"],
  COLLECT: ["items", "proofImage", "notes"],
  CONFIRM_FEE: [],
  MARK_PAID: ["transactionId"],
  COMPLETE: [],
};

function text(value: unknown, field: string, min: number, max: number) {
  const result = typeof value === "string" ? value.trim() : "";
  if (result.length < min || result.length > max) {
    throw new InputError(field, `${field} must be ${min} to ${max} characters.`);
  }
  return result;
}

function userId(value: unknown, field: string) {
  return text(value, field, 1, 120);
}

function reason(value: unknown, field: string, required: boolean) {
  if (value === undefined && !required) return undefined;
  return text(value, field, required ? 5 : 1, 300);
}

function futureDate(value: unknown) {
  const date = text(value, "confirmedDate", 10, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new InputError("confirmedDate", "Use a date in YYYY-MM-DD format.");
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new InputError("confirmedDate", "Choose a valid calendar date.");
  }
  if (date <= new Date().toISOString().slice(0, 10)) {
    throw new InputError("confirmedDate", "Choose a future date.");
  }
  return date;
}

function proofImage(value: unknown) {
  if (value === undefined) return undefined;
  const image = text(value, "proofImage", 1, 500);
  if (!cloudinaryImageUrl(image)) throw new InputError("proofImage", "Choose an uploaded Cloudinary proof image.");
  return image;
}

function weights(value: unknown, current: CollectionRequest | undefined): WeightUpdate[] {
  if (!current) throw new InputError("items", "Load the request before recording weights.");
  if (!Array.isArray(value) || value.length !== current.items.length) {
    throw new InputError("items", "Supply one actual weight for every collected item.");
  }
  const seen = new Set<string>();
  return value.map(entry => {
    const fields = objectFields(entry, ["itemId", "categoryId", "actualWeight"]);
    if ("itemId" in fields && "categoryId" in fields) throw new InputError("items", "Supply one identifier per item.");
    const rawId = "itemId" in fields ? fields.itemId : fields.categoryId;
    const categoryId = businessId(rawId, "itemId");
    const key = categoryId.toString();
    if (seen.has(key)) throw new InputError("items", "Each item may only be recorded once.");
    seen.add(key);
    if (!current.items.some(item => item.categoryId.equals(categoryId))) {
      throw new InputError("items", "One or more items do not belong to this request.");
    }
    const actualWeight = fields.actualWeight;
    if (typeof actualWeight !== "number" || !Number.isFinite(actualWeight) || actualWeight < 0.001 || actualWeight > 10_000) {
      throw new InputError("actualWeight", "Actual weight must be between 0.001 and 10,000 kg.");
    }
    return { categoryId, actualWeight: Math.round(actualWeight * 1000) / 1000 };
  });
}

export function validateTransitionInput(
  action: RequestAction,
  raw: unknown,
  current?: CollectionRequest,
): TransitionInput {
  const fields = objectFields(raw ?? {}, allowedFields[action]);
  const input: TransitionInput = {};
  if (action === "APPROVE" || action === "REASSIGN") input.operatorId = userId(fields.operatorId, "operatorId");
  if (action === "REJECT") {
    const value = reason(fields.reason, "reason", true);
    if (value !== undefined) input.reason = value;
  }
  if (action === "CANCEL") {
    const value = reason(fields.reason, "reason", false);
    if (value !== undefined) input.reason = value;
  }
  if (action === "SCHEDULE") {
    input.confirmedDate = futureDate(fields.confirmedDate);
    input.timeSlot = enumValue(fields.timeSlot, "timeSlot", ["Morning", "Afternoon", "Evening"]);
  }
  if (action === "COLLECT") {
    input.items = weights(fields.items, current);
    const notes = fields.notes === undefined ? undefined : text(fields.notes, "notes", 1, 500);
    if (notes !== undefined) input.notes = notes;
    const image = proofImage(fields.proofImage);
    if (image !== undefined) input.proofImage = image;
  }
  if (action === "MARK_PAID") {
    const transaction = fields.transactionId === undefined
      ? undefined
      : text(fields.transactionId, "transactionId", 1, 120);
    if (transaction !== undefined) input.transactionId = transaction;
  }
  return input;
}

function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

interface RequestUpdate {
  set: Record<string, unknown>;
  unset: Record<string, "">;
  history: StatusChange;
}

function buildUpdate(
  action: RequestAction,
  input: TransitionInput,
  current: CollectionRequest,
  actor: RequestActor,
  now: Date,
): RequestUpdate {
  const rule = requestTransitionRules[action];
  const set: Record<string, unknown> = { status: rule.to, updatedAt: now };
  const unset: Record<string, ""> = {};
  const history: StatusChange = { status: rule.to, changedBy: actor.id, changedAt: now, action };

  if (action === "APPROVE" || action === "REASSIGN") {
    if (!input.operatorId) throw new InputError("operatorId", "Choose an operator to assign.");
    set.operatorId = input.operatorId;
    if (action === "APPROVE") set.approvedAt = now;
    if (action === "REASSIGN" && current.operatorId === input.operatorId) throw new InputError("operatorId", "Choose a different operator.");
    history.operatorId = input.operatorId;
    if (current.operatorId) history.previousOperatorId = current.operatorId;
    unset.schedule = "";
    unset.rejectionReason = "";
    unset.cancellationReason = "";
  }
  if (action === "REJECT") {
    if (!input.reason) throw new InputError("reason", "A rejection reason is required.");
    set.rejectionReason = input.reason;
    set.rejectedAt = now;
    history.reason = input.reason;
  }
  if (action === "CANCEL") {
    const cancellationReason = input.reason ?? (actor.role === "ADMIN" ? "Cancelled by an administrator." : "Cancelled by the customer.");
    set.cancellationReason = cancellationReason;
    set.cancelledAt = now;
    history.reason = cancellationReason;
  }
  if (action === "SCHEDULE") {
    if (!input.confirmedDate || !input.timeSlot) throw new InputError("body", "Confirm a date and time slot.");
    set.schedule = { confirmedDate: input.confirmedDate, timeSlot: input.timeSlot, confirmedAt: now };
  }
  if (action === "COLLECT") {
    const collection: RequestCollection = { collectedAt: now };
    if (input.proofImage !== undefined) collection.proofImage = input.proofImage;
    if (input.notes !== undefined) collection.notes = input.notes;
    set.collection = collection;
    const items = current.items.map(item => {
      const recorded = input.items?.find(value => value.categoryId.equals(item.categoryId));
      return recorded ? { ...item, actualWeight: recorded.actualWeight } : item;
    });
    set.items = items;
    set.finalFee = roundMoney(items.reduce((total, item) => total + (item.actualWeight ?? 0) * item.pricePerKg, 0));
  }
  if (action === "CONFIRM_FEE") {
    if (current.items.some(item => item.actualWeight === undefined)) {
      throw new HttpError(409, "INVALID_STATE", "Record actual weights before confirming the fee.");
    }
    set.finalFee = roundMoney(current.items.reduce((total, item) => total + item.actualWeight! * item.pricePerKg, 0));
    set.paymentStatus = "UNPAID";
  }
  if (action === "MARK_PAID") {
    set.paymentStatus = "PAID";
    set.paidAt = now;
    if (input.transactionId !== undefined) set.verifiedTransactionId = input.transactionId;
  }
  if (action === "COMPLETE") {
    if (current.paymentStatus !== "PAID" || !current.verifiedTransactionId || !current.items.length ||
        current.items.some(item => item.processingStatus !== "PROCESSED")) {
      throw new HttpError(409, "INVALID_STATE", "Verified payment and processing of every item are required.");
    }
    set.completedAt = now;
  }

  return { set, unset, history };
}

function scopeFilter(action: RequestAction, actor: RequestActor): Filter<CollectionRequest> {
  const scope = requestTransitionRules[action].scope;
  if (scope === "ASSIGNED") return { operatorId: actor.id };
  if (scope === "OWNER_OR_ANY_ADMIN" && actor.role === "CUSTOMER") return { customerId: actor.id };
  return {};
}

const notificationCopy: Record<RequestAction, { title: string; message: (record: CollectionRequest) => string }> = {
  APPROVE: { title: "Pickup approved", message: record => `Request ${record.requestNumber} was approved and assigned to an operator.` },
  REASSIGN: { title: "Pickup reassigned", message: record => `Pickup ${record.requestNumber} was reassigned and awaits scheduling.` },
  REJECT: { title: "Request rejected", message: record => `Request ${record.requestNumber} was rejected. Check the request for details.` },
  CANCEL: { title: "Request cancelled", message: record => `Request ${record.requestNumber} was cancelled before collection.` },
  SCHEDULE: { title: "Pickup scheduled", message: record => `Your pickup for ${record.requestNumber} is scheduled.` },
  COLLECT: { title: "Materials collected", message: record => `Materials for ${record.requestNumber} were collected and weighed.` },
  CONFIRM_FEE: { title: "Final fee ready", message: record => `The final fee for ${record.requestNumber} is ready to review.` },
  MARK_PAID: { title: "Payment confirmed", message: record => `Payment for ${record.requestNumber} was confirmed.` },
  COMPLETE: { title: "Request completed", message: record => `Request ${record.requestNumber} has been completed.` },
};

function notificationRecipients(
  action: RequestAction,
  record: CollectionRequest,
  actor: RequestActor,
  adminIds: UserId[],
  previousOperator?: UserId,
): UserId[] {
  const recipients = new Set<UserId>();
  if (action === "CANCEL") {
    adminIds.forEach(id => { recipients.add(id); });
    if (actor.role === "ADMIN") recipients.add(record.customerId);
  } else {
    recipients.add(record.customerId);
    if (action === "COMPLETE") adminIds.forEach(id => { recipients.add(id); });
  }
  if (record.operatorId) recipients.add(record.operatorId);
  if (previousOperator) recipients.add(previousOperator);
  recipients.delete(actor.id);
  return [...recipients];
}

async function activeOperatorExists(users: RequestContext["users"], operatorId: UserId, session?: ClientSession) {
  const or: { _id: string | ObjectId }[] = [{ _id: operatorId }];
  if (/^[a-f\d]{24}$/i.test(operatorId)) or.push({ _id: new ObjectId(operatorId) });
  if (session) {
    const result = await users.updateOne({ $or: or, role: "OPERATOR", isActive: true }, { $set: { updatedAt: new Date() } }, { session });
    return result.matchedCount === 1;
  }
  const found = await users.findOne({ $or: or, role: "OPERATOR", isActive: true }, { projection: { _id: 1 } });
  return found !== null;
}

export async function transitionCollectionRequest(
  contextProvider: RequestContextProvider,
  id: ObjectId,
  action: RequestAction,
  actor: RequestActor,
  rawInput: unknown,
  session?: ClientSession,
): Promise<CollectionRequest> {
  const rule = requestTransitionRules[action];
  if (!rule.roles.includes(actor.role)) {
    throw new HttpError(403, "FORBIDDEN", `This role cannot ${action.toLowerCase()} a collection request.`);
  }

  const scope = scopeFilter(action, actor);
  const { collections, users } = await contextProvider();
  const options = session ? { session } : {};
  const current = await collections.collectionRequests.findOne({ _id: id, ...scope }, options);
  if (!current) throw new HttpError(404, "NOT_FOUND", "Collection request not found.");

  const input = validateTransitionInput(action, rawInput, current);
  if (action === "APPROVE" || action === "REASSIGN") {
    const operatorAvailable = input.operatorId ? await activeOperatorExists(users, input.operatorId, session) : false;
    if (!operatorAvailable) {
      throw new HttpError(422, "OPERATOR_UNAVAILABLE", "Assign an active operator account.");
    }
  }
  if (!rule.from.includes(current.status)) {
    throw new HttpError(409, "INVALID_STATE", `This request cannot be ${action.toLowerCase()} from ${current.status}.`);
  }

  const now = new Date();
  const { set, unset, history } = buildUpdate(action, input, current, actor, now);
  const update = {
    $set: set,
    $push: { statusHistory: history },
    ...(Object.keys(unset).length ? { $unset: unset } : {}),
  } as UpdateFilter<CollectionRequest>;

  const updated = await collections.collectionRequests.findOneAndUpdate(
    { _id: id, status: { $in: [...rule.from] }, ...scope },
    update,
    { returnDocument: "after", ...options },
  );
  if (!updated) throw new HttpError(409, "INVALID_STATE", "Another change updated this request first. Refresh and retry.");

  const adminIds = action === "CANCEL" || action === "COMPLETE" ? await activeRoleIds(users, "ADMIN", session) : [];
  const copy = notificationCopy[action];
  await createNotificationWriter(collections.notifications)({
    userIds: notificationRecipients(action, updated, actor, adminIds, current.operatorId),
    requestId: id,
    title: copy.title,
    message: copy.message(updated),
  }, session);
  return updated;
}
