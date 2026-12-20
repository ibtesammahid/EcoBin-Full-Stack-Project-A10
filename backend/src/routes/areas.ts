import { pagination, listResult, direction as sortDirection } from "../http/list.js";
import { Router, type RequestHandler } from "express";
import type { Filter, ObjectId, WithId } from "mongodb";
import { authenticate, requireRole } from "../auth/jwt.js";
import { connectDatabase } from "../db.js";
import type { Area, CollectionRequest } from "../domain.js";
import { businessId, objectFields } from "../http/validation.js";
import { InputError } from "../http/errors.js";

const areaFields = ["name", "city", "description", "isActive"] as const;
type Collections = Awaited<ReturnType<typeof connectDatabase>>["collections"];
type CollectionsProvider = () => Promise<Collections>;
const liveCollections: CollectionsProvider = async () => (await connectDatabase()).collections;

function serializeArea(area: WithId<Area>) {
  return {
    id: area._id.toString(),
    name: area.name,
    city: area.city,
    description: area.description,
    isActive: area.isActive,
    createdAt: area.createdAt,
    updatedAt: area.updatedAt,
  };
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function validateArea(input: unknown): Omit<Area, "createdAt" | "updatedAt"> {
  const fields = objectFields(input, areaFields);
  const name = typeof fields.name === "string" ? fields.name.trim() : "";
  if (name.length < 2 || name.length > 80) throw new InputError("name", "Name must be 2 to 80 characters.");
  const city = typeof fields.city === "string" ? fields.city.trim() : "";
  if (city.length < 2 || city.length > 100) throw new InputError("city", "City or district must be 2 to 100 characters.");
  const description = typeof fields.description === "string" ? fields.description.trim() : "";
  if (description.length < 2 || description.length > 300) throw new InputError("description", "Description must be 2 to 300 characters.");
  if (typeof fields.isActive !== "boolean") throw new InputError("isActive", "Choose whether the area is active.");
  return { name, city, description, isActive: fields.isActive };
}

function validateAreaStatus(input: unknown) {
  const fields = objectFields(input, ["isActive"]);
  if (typeof fields.isActive !== "boolean") throw new InputError("isActive", "Choose whether the area is active.");
  return { isActive: fields.isActive };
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
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > max) throw new InputError(field, `${field} must be between 1 and ${max}.`);
  return parsed;
}

function statusParam(value: unknown): "all" | "active" | "inactive" {
  if (value === undefined) return "all";
  if (value !== "all" && value !== "active" && value !== "inactive") throw new InputError("status", "Use all, active or inactive.");
  return value;
}

function areaFilter(query: string, active?: boolean): Filter<Area> {
  const clauses: Filter<Area>[] = [];
  if (active !== undefined) clauses.push({ isActive: active });
  if (query) {
    const pattern = new RegExp(escapeRegex(query), "i");
    clauses.push({ $or: [{ name: pattern }, { city: pattern }, { description: pattern }] });
  }
  return clauses.length ? { $and: clauses } : {};
}

function notFound(response: Parameters<RequestHandler>[1]) {
  response.status(404).json({ error: { code: "NOT_FOUND", message: "Area not found." } });
}

function areaId(value: unknown): ObjectId {
  return businessId(value, "id");
}

export function createPublicAreaRouter(collectionsProvider: CollectionsProvider = liveCollections) {
  const router = Router();
  router.get("/", async (request, response, next) => {
    try {
      const page = integerParam(request.query.page, "page", 1, 1_000_000);
      const pageSize = integerParam(request.query.pageSize, "pageSize", 50, 100);
      const query = searchValue(request.query.q ?? request.query.search);
      const filter = areaFilter(query, true);
      const { areas } = await collectionsProvider();
      const [total, records] = await Promise.all([
        areas.countDocuments(filter),
        areas.find(filter).sort({ city: 1, name: 1 }).skip((page - 1) * pageSize).limit(pageSize).toArray(),
      ]);
      response.json({ areas: records.map(serializeArea), page, pageSize, total, totalPages: Math.ceil(total / pageSize) });
    } catch (error) {
      next(error);
    }
  });
  return router;
}

export function createAdminAreaRouter(
  collectionsProvider: CollectionsProvider = liveCollections,
  authentication: RequestHandler = authenticate,
) {
  const router = Router();
  router.use(authentication, requireRole("ADMIN"));

  router.get("/", async (request, response, next) => {
    try {
      const { page, pageSize } = pagination(request.query, 10);
      const order = sortDirection(request.query.sort, "asc", "desc", "asc");
      const query = searchValue(request.query.q ?? request.query.search);
      const status = statusParam(request.query.status);
      const active = status === "all" ? undefined : status === "active";
      const filter = areaFilter(query, active);
      const { areas } = await collectionsProvider();
      const [total, records] = await Promise.all([
        areas.countDocuments(filter),
        areas.find(filter).sort({ city: order, name: order, _id: order }).skip((page - 1) * pageSize).limit(pageSize).toArray(),
      ]);
      const data = records.map(serializeArea);
      response.json({ areas: data, ...listResult(data, page, pageSize, total) });
    } catch (error) {
      next(error);
    }
  });

  router.get("/:id", async (request, response, next) => {
    let id: ObjectId;
    try {
      id = areaId(request.params.id);
    } catch (error) {
      next(error);
      return;
    }
    try {
      const { areas } = await collectionsProvider();
      const area = await areas.findOne({ _id: id });
      if (!area) {
        notFound(response);
        return;
      }
      response.json({ area: serializeArea(area) });
    } catch (error) {
      next(error);
    }
  });

  router.post("/", async (request, response, next) => {
    try {
      const input = validateArea(request.body);
      const { areas } = await collectionsProvider();
      const name = new RegExp(`^${escapeRegex(input.name)}$`, "i");
      const city = new RegExp(`^${escapeRegex(input.city)}$`, "i");
      if (await areas.findOne({ name, city })) {
        response.status(409).json({ error: { code: "AREA_EXISTS", message: "An area with this name already exists in this city or district." } });
        return;
      }
      const now = new Date();
      const document: Area = { ...input, createdAt: now, updatedAt: now };
      const result = await areas.insertOne(document);
      response.status(201).json({ area: serializeArea({ ...document, _id: result.insertedId }) });
    } catch (error) {
      next(error);
    }
  });

  router.put("/:id", async (request, response, next) => {
    let id: ObjectId;
    let input: Omit<Area, "createdAt" | "updatedAt">;
    try {
      id = areaId(request.params.id);
      input = validateArea(request.body);
    } catch (error) {
      next(error);
      return;
    }
    try {
      const { areas } = await collectionsProvider();
      const existing = await areas.findOne({ _id: id });
      if (!existing) {
        notFound(response);
        return;
      }
      const name = new RegExp(`^${escapeRegex(input.name)}$`, "i");
      const city = new RegExp(`^${escapeRegex(input.city)}$`, "i");
      const duplicate = await areas.findOne({ name, city, _id: { $ne: id } });
      if (duplicate) {
        response.status(409).json({ error: { code: "AREA_EXISTS", message: "An area with this name already exists in this city or district." } });
        return;
      }
      const updatedAt = new Date();
      await areas.updateOne({ _id: id }, { $set: { ...input, updatedAt } });
      response.json({ area: serializeArea({ ...existing, ...input, updatedAt }) });
    } catch (error) {
      next(error);
    }
  });

  router.patch("/:id", async (request, response, next) => {
    let id: ObjectId;
    let patch: { isActive: boolean };
    try {
      id = areaId(request.params.id);
      patch = validateAreaStatus(request.body);
    } catch (error) {
      next(error);
      return;
    }
    try {
      const { areas } = await collectionsProvider();
      const existing = await areas.findOne({ _id: id });
      if (!existing) {
        notFound(response);
        return;
      }
      const updatedAt = new Date();
      await areas.updateOne({ _id: id }, { $set: { ...patch, updatedAt } });
      response.json({ area: serializeArea({ ...existing, ...patch, updatedAt }) });
    } catch (error) {
      next(error);
    }
  });

  router.delete("/:id", async (request, response, next) => {
    let id: ObjectId;
    try {
      id = areaId(request.params.id);
    } catch (error) {
      next(error);
      return;
    }
    try {
      const { areas, collectionRequests } = await collectionsProvider();
      const existing = await areas.findOne({ _id: id });
      if (!existing) {
        notFound(response);
        return;
      }
      const references = await collectionRequests.countDocuments({ "pickup.areaId": id } as Filter<CollectionRequest>);
      if (references > 0) {
        response.status(409).json({ error: { code: "AREA_IN_USE", message: "This area is referenced by collection requests. Deactivate it instead of deleting it." } });
        return;
      }
      await areas.deleteOne({ _id: id });
      response.json({ deleted: true, id: id.toString() });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

export const areaRouter = createPublicAreaRouter();
export const adminAreaRouter = createAdminAreaRouter();
