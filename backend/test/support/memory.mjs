import { ObjectId } from "mongodb";

function equal(left, right) {
  if (left instanceof ObjectId || right instanceof ObjectId) {
    return String(left) === String(right);
  }
  return left === right;
}

function matchesValue(actual, expected) {
  if (expected instanceof RegExp) return typeof actual === "string" && expected.test(actual);
  if (expected && typeof expected === "object" && !Array.isArray(expected)) {
    if ("$in" in expected) return expected.$in.some(value => matchesValue(actual, value));
    if ("$nin" in expected) return !expected.$nin.some(value => matchesValue(actual, value));
    if ("$ne" in expected) return !matchesValue(actual, expected.$ne);
    if ("$exists" in expected) return expected.$exists ? actual !== undefined : actual === undefined;
    if ("$eq" in expected) return matchesValue(actual, expected.$eq);
  }
  return equal(actual, expected);
}

export function matches(document, filter = {}) {
  return Object.entries(filter).every(([key, expected]) => {
    if (key === "$and") return expected.every(condition => matches(document, condition));
    if (key === "$or") return expected.some(condition => matches(document, condition));
    return matchesValue(document[key], expected);
  });
}

export function memoryCollection(documents) {
  function clone(value) {
    return value ? { ...value } : null;
  }

  return {
    documents,
    find(filter = {}, options = {}) {
      let rows = documents.filter(document => matches(document, filter));
      if (options.projection) rows = rows.map(row => {
        const projected = {};
        for (const key of Object.keys(options.projection)) if (key in row) projected[key] = row[key];
        return projected;
      });
      let offset = 0;
      let limit = Number.MAX_SAFE_INTEGER;
      const cursor = {
        sort(spec) {
          const fields = Object.entries(spec);
          rows = [...rows].sort((left, right) => {
            for (const [field, direction] of fields) {
              const a = left[field];
              const b = right[field];
              const order = a instanceof Date && b instanceof Date
                ? a.getTime() - b.getTime()
                : String(a ?? "").localeCompare(String(b ?? ""));
              if (order) return order * direction;
            }
            return 0;
          });
          return cursor;
        },
        skip(value) { offset = value; return cursor; },
        limit(value) { limit = value; return cursor; },
        async toArray() { return rows.slice(offset, offset + limit).map(clone); },
      };
      return cursor;
    },
    async countDocuments(filter = {}) {
      return documents.filter(document => matches(document, filter)).length;
    },
    async findOne(filter = {}) {
      return clone(documents.find(document => matches(document, filter)));
    },
    async insertOne(document) {
      const insertedId = document._id ?? new ObjectId();
      documents.push({ ...document, _id: insertedId });
      return { insertedId };
    },
    async insertMany(rows) {
      const insertedIds = {};
      rows.forEach((row, index) => {
        insertedIds[index] = row._id ?? new ObjectId();
        documents.push({ ...row, _id: insertedIds[index] });
      });
      return { insertedIds };
    },
    async updateOne(filter, update) {
      const document = documents.find(value => matches(value, filter));
      if (!document) return { matchedCount: 0, modifiedCount: 0 };
      Object.assign(document, update.$set ?? {});
      return { matchedCount: 1, modifiedCount: 1 };
    },
    async updateMany(filter, update) {
      let modifiedCount = 0;
      for (const document of documents) {
        if (!matches(document, filter)) continue;
        Object.assign(document, update.$set ?? {});
        modifiedCount += 1;
      }
      return { matchedCount: modifiedCount, modifiedCount };
    },
    async findOneAndUpdate(filter, update, options = {}) {
      const index = documents.findIndex(document => matches(document, filter));
      if (index < 0) return null;
      const before = clone(documents[index]);
      Object.assign(documents[index], update.$set ?? {});
      for (const [field, value] of Object.entries(update.$push ?? {})) {
        documents[index][field] = [...(documents[index][field] ?? []), ...(Array.isArray(value) ? value : [value])];
      }
      for (const field of Object.keys(update.$unset ?? {})) delete documents[index][field];
      return options.returnDocument === "before" ? before : clone(documents[index]);
    },
    async deleteMany(filter = {}) {
      let deletedCount = 0;
      for (let index = documents.length - 1; index >= 0; index -= 1) {
        if (matches(documents[index], filter)) {
          documents.splice(index, 1);
          deletedCount += 1;
        }
      }
      return { deletedCount };
    },
  };
}

export function seedRequest(overrides = {}) {
  const now = new Date("2026-01-01T00:00:00.000Z");
  return {
    _id: new ObjectId("100000000000000000000001"),
    requestNumber: "REQ-1001",
    customerId: "customer-1",
    customerName: "Casey Customer",
    customerPhone: "+15550000001",
    items: [
      {
        categoryId: new ObjectId("200000000000000000000001"),
        categoryName: "Paper",
        pricePerKg: 10,
        estimatedWeight: 2,
        processingStatus: "PENDING",
      },
      {
        categoryId: new ObjectId("200000000000000000000002"),
        categoryName: "Metal",
        pricePerKg: 20,
        estimatedWeight: 3,
        processingStatus: "PENDING",
      },
    ],
    pickup: {
      address: "12 River Road",
      areaId: new ObjectId("300000000000000000000001"),
      areaName: "North",
      areaCity: "Metro",
      preferredDate: "2027-01-05",
      preferredTimeSlot: "Morning",
    },
    estimatedFee: 80,
    status: "REQUESTED",
    paymentStatus: "UNPAID",
    statusHistory: [{ status: "REQUESTED", changedBy: "customer-1", changedAt: now }],
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

export function requestFixture(overrides = {}) {
  const request = seedRequest(overrides);
  const requests = [request];
  const notifications = [];
  const users = [
    { _id: "admin-1", role: "ADMIN", isActive: true },
    { _id: "admin-2", role: "ADMIN", isActive: true },
    { _id: "operator-1", role: "OPERATOR", isActive: true },
    { _id: "operator-2", role: "OPERATOR", isActive: true },
    { _id: "operator-off", role: "OPERATOR", isActive: false },
    { _id: "customer-1", role: "CUSTOMER", isActive: true },
    { _id: "customer-2", role: "CUSTOMER", isActive: true },
  ];
  const collections = {
    collectionRequests: memoryCollection(requests),
    notifications: memoryCollection(notifications),
  };
  const contextProvider = async () => ({ collections, users: memoryCollection(users) });
  return { request, requests, notifications, users, collections, contextProvider };
}
