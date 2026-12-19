import Stripe from "stripe";
import { MongoServerError, type ObjectId, type WithId, type Filter } from "mongodb";
import { randomUUID } from "node:crypto";
import { connectDatabase } from "../db.js";
import type { Payment } from "../domain.js";
import { HttpError } from "../http/errors.js";
import { createNotificationWriter } from "../notifications/notification-service.js";

type Attempt = WithId<Payment>;
type Checkout = Stripe.Checkout.Session;
type Sessions = Pick<Stripe["checkout"]["sessions"], "create" | "retrieve" | "expire" | "list">;
const expand = ["payment_intent.latest_charge"];
const conflict = () =>
  new HttpError(
    409,
    "PAYMENT_CONFLICT",
    "Payment details do not match. Refresh the request before trying again.",
  );
export const missing = () => new HttpError(404, "NOT_FOUND", "Payment or request not found.");
const pending = () =>
  new HttpError(
    503,
    "CHECKOUT_UNAVAILABLE",
    "Payment confirmation is pending. Check payment history before retrying.",
  );

function stripeSessions(): Sessions {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key?.startsWith("sk_test_"))
    throw new HttpError(503, "CHECKOUT_UNAVAILABLE", "Test checkout is not configured.");
  return new Stripe(key, { timeout: 10000, maxNetworkRetries: 1 }).checkout.sessions;
}

export function minorUnits(fee: unknown) {
  if (typeof fee !== "number" || !Number.isFinite(fee)) throw conflict();
  const minor = Math.round(fee * 100);
  if (minor < 1 || minor > 99999999 || minor / 100 !== fee) throw conflict();
  return minor;
}

function checkoutOrigin() {
  const url = new URL(process.env.CLIENT_URL || "http://localhost:3000");
  if (!["https:", "http:"].includes(url.protocol)) throw conflict();
  return url.origin;
}

async function reserve(requestId: ObjectId, customerId: string) {
  const {
    collections: { payments, collectionRequests },
    client,
  } = await connectDatabase();
  const existing = () => payments.findOne({ requestId, customerId, status: "PENDING" });
  try {
    return await client.withSession((session) =>
      session.withTransaction(async () => {
        const request = await collectionRequests.findOne({ _id: requestId, customerId }, { session });
        if (!request) throw missing();
        if (request.status !== "AWAITING_PAYMENT") throw conflict();
        const amountMinor = minorUnits(request.finalFee);
        const previous = await payments.findOne({ requestId, customerId, status: "PENDING" }, { session });
        if (previous) return previous;
        const now = new Date();
        const lock = await collectionRequests.updateOne(
          {
            _id: requestId,
            customerId,
            status: "AWAITING_PAYMENT",
            paymentStatus: { $in: ["UNPAID", "FAILED"] },
            finalFee: amountMinor / 100,
          },
          { $set: { paymentStatus: "PENDING", updatedAt: now } },
          { session },
        );
        if (!lock.modifiedCount) throw conflict();
        const attempt: Payment = {
          requestId,
          customerId,
          requestNumber: request.requestNumber,
          transactionId: randomUUID(),
          checkoutOrigin: checkoutOrigin(),
          amount: amountMinor / 100,
          amountMinor,
          currency: "bdt",
          status: "PENDING",
          createdAt: now,
          updatedAt: now,
        };
        const { insertedId: _id } = await payments.insertOne(attempt, { session });
        return { ...attempt, _id };
      }),
    );
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      const winner = await existing();
      if (winner) return winner;
    }
    throw error;
  }
}

function metadata(a: Attempt) {
  return { requestId: a.requestId.toHexString(), customerId: a.customerId, attemptId: a.transactionId };
}

function matches(a: Attempt, fields: Stripe.Metadata | null) {
  return Object.entries(metadata(a)).every(([key, value]) => fields?.[key] === value);
}

function checkSession(a: Attempt, s: Checkout) {
  if (
    s.livemode !== false ||
    s.mode !== "payment" ||
    !s.id.startsWith("cs_test_") ||
    (a.checkoutSessionId && a.checkoutSessionId !== s.id) ||
    !matches(a, s.metadata) ||
    a.amountMinor !== minorUnits(a.amount) ||
    s.amount_total !== a.amountMinor ||
    s.currency !== a.currency ||
    a.currency !== "bdt"
  )
    throw conflict();
}

async function link(a: Attempt, s: Checkout) {
  checkSession(a, s);
  if (!a.checkoutSessionId) {
    const {
      collections: { payments },
    } = await connectDatabase();
    const saved = await payments.updateOne(
      { _id: a._id, $or: [{ checkoutSessionId: { $exists: false } }, { checkoutSessionId: s.id }] },
      { $set: { checkoutSessionId: s.id, updatedAt: new Date() } },
    );
    if (!saved.matchedCount) throw conflict();
  }
  return s;
}

async function lookup(a: Attempt, sessions: Sessions) {
  if (a.checkoutSessionId) return sessions.retrieve(a.checkoutSessionId, { expand });
  if (!a.checkoutOrigin || !a.amountMinor) throw pending();
  // Never replay creation beyond Stripe's guaranteed idempotency window.
  const created = Math.floor(a.createdAt.getTime() / 1000);
  if (Date.now() - a.createdAt.getTime() >= 23 * 3600000) {
    for await (const s of sessions.list({
      created: { gte: created - 60, lte: created + 86400 },
      limit: 100,
    })) {
      if (matches(a, s.metadata)) return link(a, await sessions.retrieve(s.id, { expand }));
    }
    throw pending();
  }
  const fields = metadata(a);
  let s: Checkout;
  try {
    s = await sessions.create(
      {
        mode: "payment",
        allowed_payment_method_types: ["card"],
        adaptive_pricing: { enabled: false },
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: "bdt",
              unit_amount: a.amountMinor,
              product_data: { name: `Collection ${a.requestNumber}` },
            },
          },
        ],
        metadata: fields,
        payment_intent_data: { metadata: fields },
        success_url: `${a.checkoutOrigin}/dashboard/payments/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${a.checkoutOrigin}/dashboard/payments/cancel?requestId=${fields.requestId}#attempt=${fields.attemptId}`,
      },
      { idempotencyKey: a.transactionId },
    );
  } catch (e) {
    if (
      e instanceof Stripe.errors.StripeInvalidRequestError &&
      (e.code === "amount_too_small" || e.code === "amount_too_large")
    ) {
      await finish(a, undefined, { status: "FAILED", outcome: "AMOUNT_REJECTED" });
      throw new HttpError(
        422,
        "INVALID_CHECKOUT_AMOUNT",
        "The fee is outside the supported card checkout range.",
      );
    }
    throw e;
  }
  await link(a, s);
  // Replayed create responses describe the original session, not its current state.
  return sessions.retrieve(s.id, { expand });
}

type Terminal =
  { status: "PAID"; intentId: string; paidAt: Date } | { status: "FAILED" | "UNPAID"; outcome: string };

async function finish(a: Attempt, sessionId: string | undefined, result: Terminal) {
  const {
    client,
    collections: { collectionRequests, payments, notifications },
  } = await connectDatabase();
  return client.withSession((session) =>
    session.withTransaction(async () => {
      const current = await payments.findOne(
        { _id: a._id, checkoutSessionId: sessionId ?? { $exists: false } },
        { session },
      );
      if (
        !current ||
        (current.gatewayTransactionId &&
          (result.status !== "PAID" || current.gatewayTransactionId !== result.intentId))
      )
        throw conflict();
      if (current.status !== "PENDING") {
        if (result.status === "PAID" && current.gatewayTransactionId !== result.intentId) throw conflict();
        return current;
      }
      const now = new Date();
      const paid = result.status === "PAID";
      const fields = paid
        ? {
            gatewayTransactionId: result.intentId,
            paidAt: result.paidAt,
            paymentMethod: "card",
            gatewayOutcome: "VERIFIED",
          }
        : { gatewayOutcome: result.outcome };
      const saved = await payments.findOneAndUpdate(
        { _id: a._id, status: "PENDING" },
        { $set: { ...fields, status: result.status, updatedAt: now } },
        { session, returnDocument: "after" },
      );
      if (!saved) throw conflict();
      const request = await collectionRequests.findOneAndUpdate(
        {
          _id: a.requestId,
          customerId: a.customerId,
          status: "AWAITING_PAYMENT",
          paymentStatus: "PENDING",
          finalFee: a.amount,
          verifiedTransactionId: { $exists: false },
        },
        {
          $set: {
            paymentStatus: result.status,
            updatedAt: now,
            ...(paid && {
              status: "PAID" as const,
              verifiedTransactionId: result.intentId,
              paidAt: result.paidAt,
            }),
          },
          ...(paid && {
            $push: {
              statusHistory: {
                status: "PAID" as const,
                action: "MARK_PAID",
                changedAt: now,
                changedBy: a.customerId,
              },
            },
          }),
        },
        { session },
      );
      if (!request) throw conflict();
      if (paid)
        await createNotificationWriter(notifications)(
          {
            requestId: a.requestId,
            userIds: [a.customerId, ...(request.operatorId ? [request.operatorId] : [])],
            title: "Payment confirmed",
            message: `Payment for ${request.requestNumber} was verified.`,
          },
          session,
        );
      return saved;
    }),
  );
}

export class CheckoutService {
  constructor(private readonly gateway: () => Sessions = stripeSessions) {}

  private async inspect(a: Attempt, sessions: Sessions, s: Checkout, cancel = false) {
    checkSession(a, s);
    const intent = typeof s.payment_intent === "object" ? s.payment_intent : null;
    if (
      s.payment_intent &&
      (!intent ||
        !matches(a, intent.metadata) ||
        intent.currency !== "bdt" ||
        intent.amount !== a.amountMinor ||
        intent.livemode)
    )
      throw conflict();
    if (s.status === "open" && (cancel || intent?.last_payment_error)) {
      try {
        await sessions.expire(s.id);
      } catch {
        /* Payment and expiry can race. Read the authoritative state. */
      }
      const fresh = await sessions.retrieve(s.id, { expand });
      if (fresh.status !== "open") return this.inspectFinal(a, fresh, cancel, !!intent?.last_payment_error);
      checkSession(a, fresh);
      return { payment: a, url: null };
    }
    if (s.status === "open" && s.payment_status === "unpaid") return { payment: a, url: s.url };
    return this.inspectFinal(a, s);
  }

  private async inspectFinal(a: Attempt, s: Checkout, cancelled = false, previousDecline = false) {
    checkSession(a, s);
    const intent = typeof s.payment_intent === "object" ? s.payment_intent : null;
    if (
      s.payment_intent &&
      (!intent ||
        intent.livemode ||
        !matches(a, intent.metadata) ||
        intent.amount !== a.amountMinor ||
        intent.currency !== "bdt")
    )
      throw conflict();
    if (s.status === "complete" && s.payment_status === "paid" && intent?.status === "succeeded") {
      const charge = typeof intent.latest_charge === "object" ? intent.latest_charge : null;
      if (
        intent.amount_received !== a.amountMinor ||
        !charge ||
        charge.payment_intent !== intent.id ||
        charge.status !== "succeeded" ||
        charge.amount !== a.amountMinor ||
        charge.currency !== "bdt" ||
        charge.payment_method_details?.type !== "card"
      )
        throw conflict();
      return {
        payment: await finish(a, s.id, {
          status: "PAID",
          intentId: intent.id,
          paidAt: new Date(charge.created * 1000),
        }),
        url: null,
      };
    }
    if (
      s.status === "expired" &&
      s.payment_status === "unpaid" &&
      (!intent ||
        (["canceled", "requires_payment_method"].includes(intent.status) && intent.amount_received === 0))
    ) {
      const failed = previousDecline || !!intent?.last_payment_error;
      return {
        payment: await finish(a, s.id, {
          status: failed ? "FAILED" : "UNPAID",
          outcome: failed ? "DECLINED" : cancelled ? "CANCELLED" : "EXPIRED",
        }),
        url: null,
      };
    }
    return { payment: a, url: null };
  }

  async reconcile(a: Attempt, cancel = false) {
    if (a.status !== "PENDING") return { payment: a, url: null };
    try {
      const {
        collections: { collectionRequests },
      } = await connectDatabase();
      if (
        !a.amountMinor ||
        a.amountMinor !== minorUnits(a.amount) ||
        !(await collectionRequests.findOne({
          _id: a.requestId,
          customerId: a.customerId,
          status: "AWAITING_PAYMENT",
          paymentStatus: "PENDING",
          finalFee: a.amount,
        }))
      )
        throw conflict();
      const sessions = this.gateway();
      return await this.inspect(a, sessions, await lookup(a, sessions), cancel);
    } catch (e) {
      if (e instanceof HttpError) throw e;
      throw pending();
    }
  }

  async initiate(id: ObjectId, owner: string) {
    this.gateway();
    const {
      collections: { payments },
    } = await connectDatabase();
    const previous = await payments.findOne({ requestId: id, customerId: owner, status: "PENDING" });
    if (previous) {
      const result = await this.reconcile(previous);
      if (["PENDING", "PAID"].includes(result.payment.status)) return result;
    }
    return this.reconcile(await reserve(id, owner));
  }

  async verify(id: string, owner: string) {
    const {
      collections: { payments },
    } = await connectDatabase();
    try {
      const sessions = this.gateway();
      const s = await sessions.retrieve(id, { expand });
      if (s.id !== id || !s.metadata?.attemptId || s.metadata.customerId !== owner) throw missing();
      const a = await payments.findOne({ transactionId: s.metadata.attemptId, customerId: owner });
      if (!a) throw missing();
      const {
        collections: { collectionRequests },
      } = await connectDatabase();
      const request = await collectionRequests.findOne({ _id: a.requestId, customerId: owner });
      if (
        !request ||
        minorUnits(request.finalFee) !== a.amountMinor ||
        (a.status === "PAID" &&
          (request.verifiedTransactionId !== a.gatewayTransactionId || request.paymentStatus !== "PAID"))
      )
        throw conflict();
      await link(a, s);
      return (await this.inspect(a, sessions, s)).payment;
    } catch (e) {
      if (e instanceof HttpError) throw e;
      if (e instanceof Stripe.errors.StripeInvalidRequestError && e.code === "resource_missing")
        throw missing();
      throw pending();
    }
  }

  async sweep(filter: Filter<Payment>, limit: number) {
    const {
      collections: { payments },
    } = await connectDatabase();
    const records = await payments
      .find({ ...filter, status: "PENDING" })
      .sort({ checkedAt: 1, _id: 1 })
      .limit(limit)
      .toArray();
    for (const a of records) {
      try {
        await this.reconcile(a);
      } catch {
        /* Leave unresolved attempts pending for the next pass. */
      }
      await payments.updateOne({ _id: a._id, status: "PENDING" }, { $set: { checkedAt: new Date() } });
    }
  }
}
export const checkout = new CheckoutService();
