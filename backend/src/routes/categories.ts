import { pagination, listResult, direction as sortDirection } from "../http/list.js";
import { Router, type RequestHandler } from "express";
import type { Filter, ObjectId, WithId } from "mongodb";
import { authenticate, requireRole } from "../auth/jwt.js";
import { connectDatabase } from "../db.js";
import type { Category } from "../domain.js";
import { businessId } from "../http/validation.js";
import { categorySearch, categoryStatus, positiveInteger, validateCategory, validateCategoryPatch } from "../categories/validation.js";

type Collections = Awaited<ReturnType<typeof connectDatabase>>["collections"];
type CollectionsProvider = () => Promise<Collections>;
const liveCollections: CollectionsProvider = async () => (await connectDatabase()).collections;

function serializeCategory(category: WithId<Category>) {
  return {
    id: category._id.toString(),
    name: category.name,
    description: category.description,
    image: category.image,
    examples: category.examples,
    pricePerKg: category.pricePerKg,
    isActive: category.isActive,
    createdAt: category.createdAt,
    updatedAt: category.updatedAt,
  };
}

function escapedRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function searchClause(query: string): Filter<Category> | undefined {
  if (!query) return undefined;
  const expression = new RegExp(escapedRegex(query), "i");
  return { $or: [{ name: expression }, { description: expression }, { examples: expression }] };
}

function combineFilters(filters: Array<Filter<Category> | undefined>): Filter<Category> {
  const present = filters.filter((filter): filter is Filter<Category> => !!filter);
  return present.length ? { $and: present } : {};
}

function listFilter(query: string, active?: boolean): Filter<Category> {
  return combineFilters([active === undefined ? undefined : { isActive: active }, searchClause(query)]);
}

function notFound(response: Parameters<RequestHandler>[1]) {
  response.status(404).json({ error: { code: "NOT_FOUND", message: "Category not found." } });
}

function parseCategoryId(value: unknown): ObjectId {
  return businessId(value, "id");
}

export function createPublicCategoryRouter(collectionsProvider: CollectionsProvider = liveCollections) {
  const router = Router();
  const listActive: RequestHandler = async (request, response, next) => {
    try {
      const page = positiveInteger(request.query.page, "page", 1, 1_000_000);
      const pageSize = positiveInteger(request.query.pageSize, "pageSize", 12, 50);
      const query = categorySearch(request.query.q ?? request.query.search);
      const filter = listFilter(query, true);
      const { categories } = await collectionsProvider();
      const [total, records] = await Promise.all([
        categories.countDocuments(filter),
        categories.find(filter).sort({ name: 1 }).skip((page - 1) * pageSize).limit(pageSize).toArray(),
      ]);
      response.json({ categories: records.map(serializeCategory), page, pageSize, total, totalPages: Math.ceil(total / pageSize) });
    } catch (error) {
      next(error);
    }
  };

  router.get("/", listActive);
  // Retain the original footer endpoint while callers migrate to GET /api/categories.
  router.get("/active", listActive);
  router.get("/:id", async (request, response, next) => {
    let id: ObjectId;
    try {
      id = parseCategoryId(request.params.id);
    } catch (error) {
      next(error);
      return;
    }
    try {
      const { categories } = await collectionsProvider();
      const category = await categories.findOne({ _id: id, isActive: true });
      if (!category) {
        notFound(response);
        return;
      }
      response.json({ category: serializeCategory(category) });
    } catch (error) {
      next(error);
    }
  });
  return router;
}

export function createAdminCategoryRouter(
  collectionsProvider: CollectionsProvider = liveCollections,
  authentication: RequestHandler = authenticate,
) {
  const router = Router();
  router.use(authentication, requireRole("ADMIN"));

  router.get("/", async (request, response, next) => {
    try {
      const { page, pageSize } = pagination(request.query, 10);
      const order = sortDirection(request.query.sort, "asc", "desc", "asc");
      const query = categorySearch(request.query.q ?? request.query.search);
      const status = categoryStatus(request.query.status);
      const active = status === "all" ? undefined : status === "active";
      const filter = listFilter(query, active);
      const { categories } = await collectionsProvider();
      const [total, records] = await Promise.all([
        categories.countDocuments(filter),
        categories.find(filter).sort({ name: order, _id: order }).skip((page - 1) * pageSize).limit(pageSize).toArray(),
      ]);
      const data = records.map(serializeCategory);
      response.json({ categories: data, ...listResult(data, page, pageSize, total) });
    } catch (error) {
      next(error);
    }
  });

  router.get("/:id", async (request, response, next) => {
    let id: ObjectId;
    try {
      id = parseCategoryId(request.params.id);
    } catch (error) {
      next(error);
      return;
    }
    try {
      const { categories } = await collectionsProvider();
      const category = await categories.findOne({ _id: id });
      if (!category) {
        notFound(response);
        return;
      }
      response.json({ category: serializeCategory(category) });
    } catch (error) {
      next(error);
    }
  });

  router.post("/", async (request, response, next) => {
    try {
      const input = validateCategory(request.body);
      const { categories } = await collectionsProvider();
      const duplicate = await categories.findOne({ name: new RegExp(`^${escapedRegex(input.name)}$`, "i") });
      if (duplicate) {
        response.status(409).json({ error: { code: "CATEGORY_EXISTS", message: "A category with this name already exists." } });
        return;
      }
      const now = new Date();
      const document: Category = { ...input, createdAt: now, updatedAt: now };
      const result = await categories.insertOne(document);
      response.status(201).json({ category: serializeCategory({ ...document, _id: result.insertedId }) });
    } catch (error) {
      next(error);
    }
  });

  router.put("/:id", async (request, response, next) => {
    let id: ObjectId;
    let input: Omit<Category, "createdAt" | "updatedAt">;
    try {
      id = parseCategoryId(request.params.id);
      input = validateCategory(request.body);
    } catch (error) {
      next(error);
      return;
    }
    try {
      const { categories } = await collectionsProvider();
      const existing = await categories.findOne({ _id: id });
      if (!existing) {
        notFound(response);
        return;
      }
      const duplicate = await categories.findOne({
        name: new RegExp(`^${escapedRegex(input.name)}$`, "i"),
        _id: { $ne: id },
      });
      if (duplicate) {
        response.status(409).json({ error: { code: "CATEGORY_EXISTS", message: "A category with this name already exists." } });
        return;
      }
      const updatedAt = new Date();
      await categories.updateOne({ _id: id }, { $set: { ...input, updatedAt } });
      response.json({ category: serializeCategory({ ...existing, ...input, updatedAt }) });
    } catch (error) {
      next(error);
    }
  });

  router.patch("/:id", async (request, response, next) => {
    let id: ObjectId;
    let patch: { isActive: boolean };
    try {
      id = parseCategoryId(request.params.id);
      patch = validateCategoryPatch(request.body);
    } catch (error) {
      next(error);
      return;
    }
    try {
      const { categories } = await collectionsProvider();
      const existing = await categories.findOne({ _id: id });
      if (!existing) {
        notFound(response);
        return;
      }
      const updatedAt = new Date();
      await categories.updateOne({ _id: id }, { $set: { ...patch, updatedAt } });
      response.json({ category: serializeCategory({ ...existing, ...patch, updatedAt }) });
    } catch (error) {
      next(error);
    }
  });

  router.delete("/:id", async (request, response, next) => {
    let id: ObjectId;
    try {
      id = parseCategoryId(request.params.id);
    } catch (error) {
      next(error);
      return;
    }
    try {
      const { categories, collectionRequests } = await collectionsProvider();
      const existing = await categories.findOne({ _id: id });
      if (!existing) {
        notFound(response);
        return;
      }
      const references = await collectionRequests.countDocuments({ items: { $elemMatch: { categoryId: id } } });
      if (references > 0) {
        const updatedAt = new Date();
        await categories.updateOne({ _id: id }, { $set: { isActive: false, updatedAt } });
        response.json({ action: "deactivated", category: serializeCategory({ ...existing, isActive: false, updatedAt }) });
        return;
      }
      await categories.deleteOne({ _id: id });
      response.json({ action: "deleted", id: id.toString() });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

export const categoryRouter = createPublicCategoryRouter();
export const adminCategoryRouter = createAdminCategoryRouter();
