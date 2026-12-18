import { Router, type RequestHandler } from "express";
import type { Filter, ObjectId, WithId } from "mongodb";
import { authenticate, requireRole } from "../auth/jwt.js";
import { connectDatabase } from "../db.js";
import type { RecyclingCenter } from "../domain.js";
import { InputError } from "../http/errors.js";
import { businessId, objectFields } from "../http/validation.js";

const centerFields = ["name", "address", "isActive"] as const;
type Collections = Awaited<ReturnType<typeof connectDatabase>>["collections"];
type CollectionsProvider = () => Promise<Collections>;
const liveCollections: CollectionsProvider = async () => (await connectDatabase()).collections;

interface CenterInput {
  name: string;
  address: string;
  isActive: boolean;
}

type CenterChanges = Partial<CenterInput>;

function serializeCenter(center: WithId<RecyclingCenter>) {
  return {
    id: center._id.toString(),
    name: center.name,
    address: center.address,
    isActive: center.isActive,
    createdAt: center.createdAt,
    updatedAt: center.updatedAt,
  };
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function validateName(value: unknown): string {
  const name = typeof value === "string" ? value.trim() : "";
  if (name.length < 2 || name.length > 100) throw new InputError("name", "Name must be 2 to 100 characters.");
  return name;
}

function validateAddress(value: unknown): string {
  const address = typeof value === "string" ? value.trim() : "";
  if (address.length < 5 || address.length > 200) throw new InputError("address", "Address must be 5 to 200 characters.");
  return address;
}

function validateActive(value: unknown): boolean {
  if (typeof value !== "boolean") throw new InputError("isActive", "Choose whether the center is active.");
  return value;
}

function validateCenter(input: unknown): CenterInput {
  const fields = objectFields(input, centerFields);
  return {
    name: validateName(fields.name),
    address: validateAddress(fields.address),
    isActive: validateActive(fields.isActive),
  };
}

function validateCenterChanges(input: unknown): CenterChanges {
  const fields = objectFields(input, centerFields);
  if (!Object.keys(fields).length) throw new InputError("body", "Supply at least one recycling center change.");
  const changes: CenterChanges = {};
  if ("name" in fields) changes.name = validateName(fields.name);
  if ("address" in fields) changes.address = validateAddress(fields.address);
  if ("isActive" in fields) changes.isActive = validateActive(fields.isActive);
  return changes;
}

function searchValue(value: unknown) {
  if (value === undefined) return "";
  if (typeof value !== "string" || value.length > 100) throw new InputError("q", "Search must be at most 100 characters.");
  return value.trim();
}

function integerParam(value: unknown, field: string, fallback: number, max: number) {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^\d+$/.test(value)) throw new InputError(field, `Use a positive integer for ${field}.`);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > max) {
    throw new InputError(field, `${field} must be between 1 and ${max}.`);
  }
  return parsed;
}

function statusParam(value: unknown): "all" | "active" | "inactive" {
  if (value === undefined) return "all";
  if (value !== "all" && value !== "active" && value !== "inactive") {
    throw new InputError("status", "Use all, active or inactive.");
  }
  return value;
}

function centerFilter(query: string, active?: boolean): Filter<RecyclingCenter> {
  const clauses: Filter<RecyclingCenter>[] = [];
  if (active !== undefined) clauses.push({ isActive: active });
  if (query) {
    const pattern = new RegExp(escapeRegex(query), "i");
    clauses.push({ $or: [{ name: pattern }, { address: pattern }] });
  }
  return clauses.length ? { $and: clauses } : {};
}

function notFound(response: Parameters<RequestHandler>[1]) {
  response.status(404).json({ error: { code: "NOT_FOUND", message: "Recycling center not found." } });
}

function centerId(value: unknown): ObjectId {
  return businessId(value, "id");
}

export function createPublicRecyclingCenterRouter(
  collectionsProvider: CollectionsProvider = liveCollections,
  authentication: RequestHandler = authenticate,
) {
  const router = Router();
  router.use(authentication, requireRole("ADMIN", "OPERATOR"));

  router.get("/", async (request, response, next) => {
    try {
      const page = integerParam(request.query.page, "page", 1, 1_000_000);
      const pageSize = integerParam(request.query.pageSize, "pageSize", 50, 100);
      const query = searchValue(request.query.q ?? request.query.search);
      const filter = centerFilter(query, true);
      const { recyclingCenters } = await collectionsProvider();
      const [total, records] = await Promise.all([
        recyclingCenters.countDocuments(filter),
        recyclingCenters.find(filter).sort({ name: 1 }).skip((page - 1) * pageSize).limit(pageSize).toArray(),
      ]);
      response.json({
        recyclingCenters: records.map(serializeCenter),
        page, pageSize, total, totalPages: Math.ceil(total / pageSize),
      });
    } catch (error) {
      next(error);
    }
  });
  return router;
}

export function createAdminRecyclingCenterRouter(
  collectionsProvider: CollectionsProvider = liveCollections,
  authentication: RequestHandler = authenticate,
) {
  const router = Router();
  router.use(authentication, requireRole("ADMIN"));

  router.get("/", async (request, response, next) => {
    try {
      const page = integerParam(request.query.page, "page", 1, 1_000_000);
      const pageSize = integerParam(request.query.pageSize, "pageSize", 10, 50);
      const query = searchValue(request.query.q ?? request.query.search);
      const status = statusParam(request.query.status);
      const active = status === "all" ? undefined : status === "active";
      const filter = centerFilter(query, active);
      const { recyclingCenters } = await collectionsProvider();
      const [total, records] = await Promise.all([
        recyclingCenters.countDocuments(filter),
        recyclingCenters.find(filter).sort({ name: 1 }).skip((page - 1) * pageSize).limit(pageSize).toArray(),
      ]);
      response.json({
        recyclingCenters: records.map(serializeCenter),
        page, pageSize, total, totalPages: Math.ceil(total / pageSize),
      });
    } catch (error) {
      next(error);
    }
  });

  router.get("/:id", async (request, response, next) => {
    let id: ObjectId;
    try {
      id = centerId(request.params.id);
    } catch (error) {
      next(error);
      return;
    }
    try {
      const { recyclingCenters } = await collectionsProvider();
      const center = await recyclingCenters.findOne({ _id: id });
      if (!center) {
        notFound(response);
        return;
      }
      response.json({ recyclingCenter: serializeCenter(center) });
    } catch (error) {
      next(error);
    }
  });

  router.post("/", async (request, response, next) => {
    try {
      const input = validateCenter(request.body);
      const { recyclingCenters } = await collectionsProvider();
      const name = new RegExp(`^${escapeRegex(input.name)}$`, "i");
      const address = new RegExp(`^${escapeRegex(input.address)}$`, "i");
      if (await recyclingCenters.findOne({ name, address })) {
        response.status(409).json({
          error: { code: "CENTER_EXISTS", message: "A recycling center with this name already exists at this address." },
        });
        return;
      }
      const now = new Date();
      const document: RecyclingCenter = { ...input, createdAt: now, updatedAt: now };
      const result = await recyclingCenters.insertOne(document);
      response.status(201).json({ recyclingCenter: serializeCenter({ ...document, _id: result.insertedId }) });
    } catch (error) {
      next(error);
    }
  });

  router.patch("/:id", async (request, response, next) => {
    let id: ObjectId;
    let changes: CenterChanges;
    try {
      id = centerId(request.params.id);
      changes = validateCenterChanges(request.body);
    } catch (error) {
      next(error);
      return;
    }
    try {
      const { recyclingCenters } = await collectionsProvider();
      const existing = await recyclingCenters.findOne({ _id: id });
      if (!existing) {
        notFound(response);
        return;
      }
      const name = changes.name === undefined ? existing.name : new RegExp(`^${escapeRegex(changes.name)}$`, "i");
      const address = changes.address === undefined ? existing.address : new RegExp(`^${escapeRegex(changes.address)}$`, "i");
      const duplicate = await recyclingCenters.findOne({ name, address, _id: { $ne: id } });
      if (duplicate) {
        response.status(409).json({
          error: { code: "CENTER_EXISTS", message: "A recycling center with this name already exists at this address." },
        });
        return;
      }
      const updatedAt = new Date();
      await recyclingCenters.updateOne({ _id: id }, { $set: { ...changes, updatedAt } });
      response.json({ recyclingCenter: serializeCenter({ ...existing, ...changes, updatedAt }) });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

export const recyclingCenterRouter = createPublicRecyclingCenterRouter();
export const adminRecyclingCenterRouter = createAdminRecyclingCenterRouter();
