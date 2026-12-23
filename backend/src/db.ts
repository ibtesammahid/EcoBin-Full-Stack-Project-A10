import { MongoClient, MongoServerError, type Collection, type Db, type Document, type IndexDescription } from "mongodb";
import type { Area, Category, CollectionRequest, Notification, Payment, RecyclingCenter } from "./domain.js";

export function databaseName(env: NodeJS.ProcessEnv) {
  const dev = env.MONGODB_DB_DEV ?? "ecobin_dev";
  const prod = env.MONGODB_DB_PROD ?? "ecobin_prod";
  if (!dev.trim() || !prod.trim() || dev.toLowerCase() === prod.toLowerCase()) {
    throw new Error("Configure distinct development and production database names.");
  }
  // Vercel sets VERCEL_ENV=production|preview|development. Prefer it when present so
  // preview/development deployments never silently use the production database; fall back
  // to NODE_ENV for non-Vercel runtimes.
  const vercelEnv = env.VERCEL_ENV;
  const production = vercelEnv ? vercelEnv === "production" : env.NODE_ENV === "production";
  return production ? prod : dev;
}

export const requestIndexSpecs: IndexDescription[] = [
  { key: { customerId: 1, createdAt: -1, _id: -1 } },
  { key: { operatorId: 1, createdAt: -1, _id: -1 } },
  { key: { createdAt: -1, _id: -1 } },
  { key: { operatorId: 1, status: 1, paymentStatus: 1, paidAt: 1, _id: 1 } },
  { key: { requestNumber: 1 }, unique: true, name: "requestNumber_unique" },
  { key: { customerId: 1, createdAt: -1 }, name: "customer_history" },
  { key: { operatorId: 1, status: 1, createdAt: -1 }, name: "operator_work" },
  { key: { status: 1, createdAt: -1 }, name: "status_queue" },
];

export const notificationIndexSpecs: IndexDescription[] = [
  { key: { userId: 1, createdAt: -1 }, name: "recipient_feed" },
  { key: { userId: 1, isRead: 1 }, name: "recipient_unread" },
  { key: { userId: 1, requestId: 1 }, name: "recipient_request" },
];

export function businessCollections(db: Db) {
  return {
    categories: db.collection<Category>("categories"),
    areas: db.collection<Area>("areas"),
    recyclingCenters: db.collection<RecyclingCenter>("recyclingCenters"),
    collectionRequests: db.collection<CollectionRequest>("collectionRequests"),
    payments: db.collection<Payment>("payments"),
    notifications: db.collection<Notification>("notifications"),
  };
}

function sameKey(left: Record<string, unknown>, right: Record<string, unknown>) {
  const a = Object.entries(left);
  const b = Object.entries(right);
  return a.length === b.length && a.every(([key, value], index) => b[index]?.[0] === key && b[index]?.[1] === value);
}

async function ensureIndexes<T extends Document>(collection: Collection<T>, specs: IndexDescription[]) {
  const existing = await collection.indexes().catch((error: unknown) => {
    if (error instanceof MongoServerError && error.code === 26) return [];
    throw error;
  });
  for (const spec of specs) {
    const key = spec.key as Record<string, unknown>;
    const match = existing.find((index) => sameKey(index.key as Record<string, unknown>, key));
    if (match) {
      if (spec.unique && !match.unique) {
        throw new Error(`Index ${String(match.name)} on ${collection.collectionName} exists without the required unique constraint.`);
      }
      continue;
    }
    await collection.createIndex(spec.key, spec);
  }
}

async function openDatabase() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is required.");
  const name = databaseName(process.env);
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  try {
    await client.connect();
    const db = client.db(name);
    await db.command({ ping: 1 });
    const collections = businessCollections(db);
    const { categories, areas, recyclingCenters, collectionRequests, payments, notifications } = collections;
    await ensureIndexes(db.collection("user"), [{ key: { role: 1, name: 1, _id: 1 } }]);
    await ensureIndexes(categories, [{ key: { name: 1, _id: 1 } }, { key: { isActive: 1, name: 1 } }]);
    await ensureIndexes(areas, [{ key: { city: 1, name: 1, _id: 1 } }, { key: { isActive: 1, city: 1, name: 1 } }]);
    await ensureIndexes(recyclingCenters, [{ key: { isActive: 1, name: 1 } }]);
    await ensureIndexes(collectionRequests, requestIndexSpecs);
    await ensureIndexes(payments, [
      { key: { customerId: 1, createdAt: -1, _id: -1 } },
      { key: { transactionId: 1 }, unique: true },
      { key: { checkoutSessionId: 1 }, unique: true, partialFilterExpression: { checkoutSessionId: { $type: "string" } } },
      { key: { gatewayTransactionId: 1 }, unique: true, partialFilterExpression: { gatewayTransactionId: { $type: "string" } } },
      { key: { requestId: 1, status: 1 }, unique: true, name: "one_pending_attempt", partialFilterExpression: { status: "PENDING" } },
      { key: { requestId: 1 }, unique: true, name: "one_paid_payment", partialFilterExpression: { status: "PAID" } },
      { key: { status: 1, checkedAt: 1 } },
      { key: { requestId: 1, createdAt: -1 } },
      { key: { customerId: 1, createdAt: -1 } },
    ]);
    await ensureIndexes(notifications, notificationIndexSpecs);
    return { client, db, collections };
  } catch (error) {
    await client.close();
    throw error;
  }
}

let connection: ReturnType<typeof openDatabase> | undefined;

export function connectDatabase() {
  connection ??= openDatabase().catch((error: unknown) => {
    connection = undefined;
    throw error;
  });
  return connection;
}
