import { Router, type RequestHandler } from "express";
import { ObjectId, type Filter, type WithId } from "mongodb";
import { authenticate, authenticatedUserId, requireRole, userIdFilter } from "../auth/jwt.js";
import { cloudinaryImageUrl } from "../cloudinary.js";
import { connectDatabase } from "../db.js";
import type { CollectionRequest, RequestStatus, Role } from "../domain.js";
import type { DirectoryUser } from "../requests/context.js";
import { transitionCollectionRequest } from "../requests/transitions.js";
import { HttpError, InputError } from "../http/errors.js";
import { businessId, objectFields } from "../http/validation.js";

interface OperatorRecord {
  _id: string | ObjectId;
  name: string;
  email: string;
  phone?: string;
  image?: string | null;
  role: Role;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

type Runtime = Awaited<ReturnType<typeof connectDatabase>>;
type RuntimeProvider = () => Promise<Runtime>;
const liveRuntime: RuntimeProvider = connectDatabase;
const resolvedStatuses: RequestStatus[] = ["COMPLETED", "REJECTED", "CANCELLED"];
const collectedStages: RequestStatus[] = ["COLLECTED", "AWAITING_PAYMENT", "PAID", "COMPLETED"];

function operatorFilter(id?: string): Filter<OperatorRecord> {
  const base = (id ? userIdFilter(id) : {}) as Filter<OperatorRecord>;
  return { ...base, role: "OPERATOR" };
}

export function assignableOperatorFilter(): Filter<OperatorRecord> {
  return { role: "OPERATOR", isActive: true };
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function serializeOperator(user: WithId<OperatorRecord>, assignedRequests = 0, unresolvedRequests = 0) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    phone: user.phone ?? "",
    image: user.image ?? null,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    assignedRequests,
    unresolvedRequests,
  };
}

function parseSearch(value: unknown) {
  if (value === undefined) return "";
  if (typeof value !== "string" || value.length > 100) throw new InputError("q", "Search must be at most 100 characters.");
  return value.trim();
}

function parsePage(value: unknown, field: string, fallback: number, max: number) {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^\d+$/.test(value)) throw new InputError(field, `Use a positive integer for ${field}.`);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > max) throw new InputError(field, `${field} must be between 1 and ${max}.`);
  return parsed;
}

function parseStatus(value: unknown): "all" | "active" | "inactive" {
  if (value === undefined) return "all";
  if (value !== "all" && value !== "active" && value !== "inactive") throw new InputError("status", "Use all, active or inactive.");
  return value;
}

function operatorListFilter(query: string, status: "all" | "active" | "inactive"): Filter<OperatorRecord> {
  const clauses: Filter<OperatorRecord>[] = [operatorFilter()];
  if (status !== "all") clauses.push({ isActive: status === "active" });
  if (query) {
    const pattern = new RegExp(escapeRegex(query), "i");
    clauses.push({ $or: [{ name: pattern }, { email: pattern }, { phone: pattern }] });
  }
  return { $and: clauses };
}

function notFound(response: Parameters<RequestHandler>[1]) {
  response.status(404).json({ error: { code: "NOT_FOUND", message: "Operator account not found." } });
}

function operatorId(value: unknown) {
  return businessId(value, "id").toHexString();
}

function accountIdVariants(id: string) {
  return /^[a-f\d]{24}$/i.test(id) ? [id, new ObjectId(id)] : [id];
}

function assignableRequestsFilter(): Filter<CollectionRequest> {
  return {
    status: { $in: ["REQUESTED", "APPROVED", "SCHEDULED"] },
    $or: [{ operatorId: { $exists: false } }, { operatorId: null }, { operatorId: "" }],
  } as Filter<CollectionRequest>;
}

function requestNotAssignable(message: string) {
  return { error: { code: "REQUEST_NOT_ASSIGNABLE", message } };
}

export function createAdminOperatorRouter(runtimeProvider: RuntimeProvider = liveRuntime, authentication: RequestHandler = authenticate) {
  const router = Router();
  router.use(authentication, requireRole("ADMIN"));

  router.get("/", async (request, response, next) => {
    try {
      const page = parsePage(request.query.page, "page", 1, 1_000_000);
      const pageSize = parsePage(request.query.pageSize, "pageSize", 20, 50);
      const query = parseSearch(request.query.q ?? request.query.search);
      const status = parseStatus(request.query.status);
      const runtime = await runtimeProvider();
      const users = runtime.db.collection<OperatorRecord>("user");
      const filter = operatorListFilter(query, status);
      const [total, records] = await Promise.all([
        users.countDocuments(filter),
        users.find(filter, { projection: { name: 1, email: 1, phone: 1, image: 1, role: 1, isActive: 1, createdAt: 1, updatedAt: 1 } })
          .sort({ name: 1 }).skip((page - 1) * pageSize).limit(pageSize).toArray(),
      ]);
      const operators = await Promise.all(records.map(async record => {
        const id = record._id.toString();
        const [assignedRequests, unresolvedRequests] = await Promise.all([
          runtime.collections.collectionRequests.countDocuments({ operatorId: id }),
          runtime.collections.collectionRequests.countDocuments({ operatorId: id, status: { $nin: resolvedStatuses } }),
        ]);
        return serializeOperator(record, assignedRequests, unresolvedRequests);
      }));
      response.set("Cache-Control", "no-store").json({ operators, page, pageSize, total, totalPages: Math.ceil(total / pageSize) });
    } catch (error) {
      next(error);
    }
  });

  router.get("/stats", async (_request, response, next) => {
    try {
      const runtime = await runtimeProvider();
      const users = runtime.db.collection<OperatorRecord>("user");
      const operators = await users.find(operatorFilter(), { projection: { name: 1, email: 1, isActive: 1 } }).sort({ name: 1 }).toArray();
      const rows = await Promise.all(operators.map(async (op) => {
        const operatorId = op._id.toString();
        const [assigned, completed, collectedKgRows, recycledKgRows] = await Promise.all([
          runtime.collections.collectionRequests.countDocuments({ operatorId }),
          runtime.collections.collectionRequests.countDocuments({ operatorId, status: "COMPLETED" }),
          runtime.collections.collectionRequests.aggregate<{ kg: number }>([
            { $match: { operatorId, status: { $in: collectedStages } } },
            { $unwind: "$items" },
            { $match: { "items.actualWeight": { $type: "number" } } },
            { $group: { _id: null, kg: { $sum: "$items.actualWeight" } } },
          ]).toArray(),
          runtime.collections.collectionRequests.aggregate<{ kg: number }>([
            { $match: { operatorId } },
            { $unwind: "$items" },
            { $match: { "items.processingStatus": "PROCESSED", "items.recycling.recyclableWeight": { $type: "number" } } },
            { $group: { _id: null, kg: { $sum: "$items.recycling.recyclableWeight" } } },
          ]).toArray(),
        ]);
        return {
          id: operatorId,
          name: op.name,
          email: op.email,
          isActive: op.isActive,
          assigned,
          completed,
          collectedKg: Math.round((collectedKgRows[0]?.kg ?? 0) * 1000) / 1000,
          recycledKg: Math.round((recycledKgRows[0]?.kg ?? 0) * 1000) / 1000,
        };
      }));
      response.set("Cache-Control", "no-store").json({ operators: rows });
    } catch (error) {
      next(error);
    }
  });

  router.get("/:id", async (request, response, next) => {
    let id: string;
    try {
      id = operatorId(request.params.id);
    } catch (error) {
      next(error);
      return;
    }
    try {
      const runtime = await runtimeProvider();
      const user = await runtime.db.collection<OperatorRecord>("user").findOne({ ...operatorFilter(id) });
      if (!user) {
        notFound(response);
        return;
      }
      const [assignedRequests, unresolvedRequests, assignments] = await Promise.all([
        runtime.collections.collectionRequests.countDocuments({ operatorId: id }),
        runtime.collections.collectionRequests.countDocuments({ operatorId: id, status: { $nin: resolvedStatuses } }),
        runtime.collections.collectionRequests.find({ operatorId: id }, {
          projection: { requestNumber: 1, status: 1, createdAt: 1, updatedAt: 1 },
        }).sort({ createdAt: -1 }).limit(20).toArray(),
      ]);
      response.set("Cache-Control", "no-store").json({
        operator: serializeOperator(user, assignedRequests, unresolvedRequests),
        assignments: assignments.map(assignment => ({ id: assignment._id, requestNumber: assignment.requestNumber, status: assignment.status, createdAt: assignment.createdAt })),
      });
    } catch (error) {
      next(error);
    }
  });

  router.get("/:id/assignable", async (request, response, next) => {
    let id: string;
    try {
      id = operatorId(request.params.id);
    } catch (error) {
      next(error);
      return;
    }
    try {
      const runtime = await runtimeProvider();
      const operator = await runtime.db.collection<OperatorRecord>("user").findOne({ ...operatorFilter(id) });
      if (!operator) {
        notFound(response);
        return;
      }
      const requests = await runtime.collections.collectionRequests.find(assignableRequestsFilter(), {
        projection: { requestNumber: 1, status: 1, customerName: 1, "pickup.areaName": 1, createdAt: 1 },
      }).sort({ createdAt: 1 }).limit(20).toArray();
      response.set("Cache-Control", "no-store").json({
        operatorId: id,
        canAssign: operator.isActive,
        requests: requests.map(item => ({
          requestNumber: item.requestNumber,
          status: item.status,
          customerName: item.customerName,
          areaName: item.pickup.areaName,
          createdAt: item.createdAt,
        })),
      });
    } catch (error) {
      next(error);
    }
  });

  router.post("/:id/assignments", async (request, response, next) => {
    let id: string;
    let fields: Record<string, unknown>;
    try {
      id = operatorId(request.params.id);
      fields = objectFields(request.body, ["requestNumber"]);
      if (typeof fields.requestNumber !== "string" || !fields.requestNumber.trim() || fields.requestNumber.trim().length > 100) {
        throw new InputError("requestNumber", "Supply a request number to assign.");
      }
    } catch (error) {
      next(error);
      return;
    }

    try {
      const runtime = await runtimeProvider();
      const users = runtime.db.collection<OperatorRecord>("user");
      const operator = await users.findOne({ ...operatorFilter(id) });
      if (!operator) {
        notFound(response);
        return;
      }
      if (!operator.isActive) {
        response.status(409).json({ error: { code: "OPERATOR_INACTIVE", message: "Reactivate this operator before assigning new work." } });
        return;
      }
      const requestNumber = fields.requestNumber.trim();
      const collectionRequest = await runtime.collections.collectionRequests.findOne({ requestNumber });
      if (!collectionRequest) {
        response.status(404).json({ error: { code: "REQUEST_NOT_FOUND", message: "Collection request not found." } });
        return;
      }
      if (resolvedStatuses.includes(collectionRequest.status)) {
        response.status(409).json(requestNotAssignable("Resolved collection requests cannot be reassigned."));
        return;
      }
      if (collectionRequest.operatorId && collectionRequest.operatorId !== id) {
        response.status(409).json(requestNotAssignable("This collection request is already assigned to another operator."));
        return;
      }
      const session = runtime.client.startSession();
      let assigned: CollectionRequest = collectionRequest;
      try {
        await session.withTransaction(async () => {
          const current = await runtime.collections.collectionRequests.findOne({ _id: collectionRequest._id }, { session });
          if (!current || (current.operatorId && current.operatorId !== id)) {
            throw new HttpError(409, "REQUEST_NOT_ASSIGNABLE", "The assignment changed. Refresh the request.");
          }
          if (current.operatorId === id && current.status !== "REQUESTED") {
            assigned = current;
            return;
          }
          assigned = await transitionCollectionRequest(
            async () => ({ collections: runtime.collections, users: runtime.db.collection<DirectoryUser>("user") }),
            current._id, current.status === "REQUESTED" ? "APPROVE" : "REASSIGN",
            { id: authenticatedUserId(request), role: "ADMIN" }, { operatorId: id }, session,
          );
        });
      } finally {
        await session.endSession();
      }
      const [assignedRequests, unresolvedRequests] = await Promise.all([
        runtime.collections.collectionRequests.countDocuments({ operatorId: id }),
        runtime.collections.collectionRequests.countDocuments({ operatorId: id, status: { $nin: resolvedStatuses } }),
      ]);
      response.set("Cache-Control", "no-store").json({
        assignment: { id: collectionRequest._id, requestNumber, operatorId: id, operatorName: operator.name, status: assigned.status },
        operator: serializeOperator(operator, assignedRequests, unresolvedRequests),
      });
    } catch (error) {
      next(error);
    }
  });

  router.patch("/:id", async (request, response, next) => {
    let id: string;
    let fields: Record<string, unknown>;
    try {
      id = operatorId(request.params.id);
      fields = objectFields(request.body, ["name", "phone", "image", "isActive"]);
      if (!Object.keys(fields).length) throw new InputError("body", "Supply at least one editable field.");
    } catch (error) {
      next(error);
      return;
    }

    try {
      const runtime = await runtimeProvider();
      const users = runtime.db.collection<OperatorRecord>("user");
      const existing = await users.findOne({ ...operatorFilter(id) });
      if (!existing) {
        notFound(response);
        return;
      }

      const changes: Partial<Pick<OperatorRecord, "name" | "phone" | "image" | "isActive">> = {};
      if ("name" in fields) {
        if (typeof fields.name !== "string" || fields.name.trim().length < 2 || fields.name.trim().length > 100) {
          throw new InputError("name", "Enter a name of 2 to 100 characters.");
        }
        changes.name = fields.name.trim();
      }
      if ("phone" in fields) {
        if (typeof fields.phone !== "string" || !/^\+?[\d ()-]{7,24}$/.test(fields.phone) || !/^\d{7,15}$/.test(fields.phone.replace(/\D/g, ""))) {
          throw new InputError("phone", "Enter a phone number with 7 to 15 digits.");
        }
        changes.phone = fields.phone.trim();
      }
      if ("image" in fields) {
        if (fields.image !== null && !cloudinaryImageUrl(fields.image)) {
          throw new InputError("image", "Choose an uploaded Cloudinary avatar.");
        }
        if (typeof fields.image === "string" && !await runtime.db.collection("imageUploads").findOne({
          userId: authenticatedUserId(request), url: fields.image,
        })) {
          throw new InputError("image", "Choose a Cloudinary image uploaded by this admin account.");
        }
        changes.image = fields.image as string | null;
      }
      if ("isActive" in fields) {
        if (typeof fields.isActive !== "boolean") throw new InputError("isActive", "Choose whether the operator is active.");
        changes.isActive = fields.isActive;
      }
      const updatedAt = new Date();
      const update = { $set: { ...changes, updatedAt } };
      if (changes.isActive === false) {
        const session = runtime.client.startSession();
        try {
          const blocked = await session.withTransaction(async () => {
            const unresolved = await runtime.collections.collectionRequests.countDocuments({
              operatorId: id, status: { $nin: resolvedStatuses },
            }, { session });
            if (unresolved) return unresolved;
            await users.updateOne(operatorFilter(id), update, { session });
            return 0;
          });
          if (blocked) {
            response.status(409).json({ error: { code: "OPERATOR_HAS_UNRESOLVED_WORK", message: "Resolve assigned work before deactivating this operator.", unresolvedRequests: blocked } });
            return;
          }
        } finally {
          await session.endSession();
        }
      } else {
        await users.updateOne(operatorFilter(id), update);
      }
      const updated = await users.findOne({ ...operatorFilter(id) });
      if (!updated) {
        notFound(response);
        return;
      }
      response.set("Cache-Control", "no-store").json({ operator: serializeOperator(updated) });
    } catch (error) {
      next(error);
    }
  });

  router.delete("/:id", async (request, response, next) => {
    let id: string;
    try {
      id = operatorId(request.params.id);
    } catch (error) {
      next(error);
      return;
    }

    const runtime = await runtimeProvider();
    const session = runtime.client.startSession();
    try {
      let outcome: "deleted" | "in-use" | "not-found" = "not-found";
      await session.withTransaction(async () => {
        const users = runtime.db.collection<OperatorRecord>("user");
        const existing = await users.findOne({ ...operatorFilter(id) }, { session });
        if (!existing) {
          outcome = "not-found";
          return;
        }
        const references = await runtime.collections.collectionRequests.countDocuments({
          $or: [{ operatorId: id }, { customerId: id }],
        }, { session });
        if (references > 0) {
          outcome = "in-use";
          return;
        }
        const userIds = accountIdVariants(id);
        await runtime.db.collection("session").deleteMany({ userId: { $in: userIds } as never }, { session });
        await runtime.db.collection("account").deleteMany({ userId: { $in: userIds } as never }, { session });
        await runtime.db.collection("verification").deleteMany({
          $or: [{ identifier: existing.email }, { userId: { $in: userIds } as never }],
        } as never, { session });
        await runtime.db.collection("notifications").deleteMany({ userId: id as never }, { session });
        await runtime.db.collection("imageUploads").deleteMany({ userId: id as never }, { session });
        await users.deleteOne({ _id: existing._id, role: "OPERATOR" } as Filter<OperatorRecord>, { session });
        outcome = "deleted";
      });
      if ((outcome as string) === "in-use") {
        response.status(409).json({ error: { code: "OPERATOR_IN_USE", message: "Operators with request history cannot be deleted. Deactivate the account after work is resolved." } });
        return;
      }
      if (outcome === "not-found") {
        notFound(response);
        return;
      }
      response.json({ deleted: true, id });
    } catch (error) {
      next(error);
    } finally {
      await session.endSession();
    }
  });

  return router;
}

export const adminOperatorRouter = createAdminOperatorRouter();

