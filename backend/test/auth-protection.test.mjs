import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import express from "express";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { ObjectId } from "mongodb";
import { findAccessibleCollectionRequest } from "../src/auth/access.ts";
import { createJwtVerifier, createAuthenticate, requireRole, userIdFilter } from "../src/auth/jwt.ts";
import { createCorsMiddleware } from "../src/http/cors.ts";
import { handleError } from "../src/http/errors.ts";
import { businessId } from "../src/http/validation.ts";

const issuer = "http://127.0.0.1";
const audience = "ecobin-api-test";
const requestId = "0123456789abcdef01234567";
let privateKey;
let apiOrigin;
let jwksServer;
let apiServer;
let signToken;

function listen(server) {
  return new Promise(resolve => server.listen(0, "127.0.0.1", () => {
    const address = server.address();
    resolve(`http://127.0.0.1:${address.port}`);
  }));
}

before(async () => {
  const pair = await generateKeyPair("EdDSA");
  privateKey = pair.privateKey;
  const jwk = await exportJWK(pair.publicKey);
  jwk.kid = "test-ed25519";
  jwk.alg = "EdDSA";
  jwk.use = "sig";
  jwksServer = createServer((request, response) => {
    if (request.url !== "/api/auth/jwks") {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "public, max-age=60" });
    response.end(JSON.stringify({ keys: [jwk] }));
  });
  const jwksOrigin = await listen(jwksServer);
  signToken = async ({ sub = "customer-1", role = "CUSTOMER", exp, iss = issuer, aud = audience } = {}) => {
    let token = new SignJWT({ role }).setProtectedHeader({ alg: "EdDSA", kid: "test-ed25519" })
      .setIssuer(iss).setAudience(aud).setSubject(sub).setIssuedAt();
    token = token.setExpirationTime(exp ?? "2m");
    return token.sign(privateKey);
  };

  const users = new Map([
    ["customer-1", { role: "CUSTOMER", isActive: true }],
    ["customer-2", { role: "CUSTOMER", isActive: true }],
    ["operator-1", { role: "OPERATOR", isActive: true }],
    ["operator-2", { role: "OPERATOR", isActive: true }],
    ["admin-1", { role: "ADMIN", isActive: true }],
    ["inactive-1", { role: "CUSTOMER", isActive: false }],
  ]);
  const authenticate = createAuthenticate({
    verifyToken: createJwtVerifier({ issuer, audience, jwksUrl: `${jwksOrigin}/api/auth/jwks` }),
    findUser: async id => users.get(id) ?? null,
  });
  const records = [{ _id: new ObjectId(requestId), customerId: "customer-1", operatorId: "operator-1", status: "SCHEDULED" }];
  const collection = {
    findOne: async filter => records.find(record => record._id.equals(filter._id) &&
      (!filter.customerId || record.customerId === filter.customerId) &&
      (!filter.operatorId || record.operatorId === filter.operatorId)) ?? null,
  };

  const app = express();
  app.get("/admin", authenticate, requireRole("ADMIN"), (_request, response) => response.json({ ok: true }));
  app.get("/requests/:id", authenticate, async (request, response, next) => {
    try {
      const id = businessId(request.params.id, "id");
      const record = await findAccessibleCollectionRequest(collection, id, request.authUser);
      if (!record) {
        response.status(404).json({ error: { code: "NOT_FOUND" } });
        return;
      }
      response.json(record);
    } catch (error) {
      next(error);
    }
  });
  app.use(handleError);
  apiServer = app.listen(0, "127.0.0.1");
  await new Promise(resolve => apiServer.once("listening", resolve));
  apiOrigin = `http://127.0.0.1:${apiServer.address().port}`;
});

after(async () => {
  await Promise.all([apiServer, jwksServer].map(server => new Promise(resolve => server.close(resolve))));
});

test("user lookup filters support Better Auth Mongo ObjectId and string IDs", () => {
  const id = "0123456789abcdef01234567";
  const filter = userIdFilter(id);
  assert.equal(filter.$or.length, 2);
  assert.equal(filter.$or[0]._id, id);
  assert.ok(filter.$or[1]._id instanceof ObjectId);
  assert.equal(filter.$or[1]._id.toHexString(), id);
  assert.deepEqual(userIdFilter("legacy-user-id"), { $or: [{ _id: "legacy-user-id" }] });
});

test("requires signed, unexpired Bearer JWTs and checks the current database role", async () => {
  for (const headers of [
    {},
    { Cookie: "better-auth.session_token=cookie-only" },
    { Authorization: "Bearer not-a-jwt" },
    { Authorization: `Bearer ${await signToken({ exp: Math.floor(Date.now() / 1000) - 5 })}` },
    { Authorization: `Bearer ${await signToken({ iss: "https://untrusted.example" })}` },
    { Authorization: `Bearer ${await signToken({ aud: "wrong-api" })}` },
  ]) {
    const response = await fetch(`${apiOrigin}/admin`, { headers });
    assert.equal(response.status, 401);
  }

  const roleSpoofedToken = await signToken({ sub: "customer-1", role: "ADMIN" });
  const forbidden = await fetch(`${apiOrigin}/admin`, { headers: { Authorization: `Bearer ${roleSpoofedToken}` } });
  assert.equal(forbidden.status, 403, "the database role must override the JWT role claim");

  const inactiveToken = await signToken({ sub: "inactive-1" });
  const inactive = await fetch(`${apiOrigin}/admin`, { headers: { Authorization: `Bearer ${inactiveToken}` } });
  assert.equal(inactive.status, 403);
});

test("filters collection request access by customer ownership or operator assignment", async () => {
  for (const [subject, expected] of [["customer-1", 200], ["operator-1", 200], ["admin-1", 200], ["customer-2", 404], ["operator-2", 404]]) {
    const token = await signToken({ sub: subject });
    const response = await fetch(`${apiOrigin}/requests/${requestId}`, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(response.status, expected, `${subject} should receive ${expected}`);
  }
});

test("CORS preflight allows configured preview origins and Authorization only from its allowlist", async () => {
  const corsApp = express();
  corsApp.use(createCorsMiddleware({
    CLIENT_URL: "http://localhost:3000",
    CLIENT_URLS: "https://ecobin-preview.example,https://ecobin-pr-2.example",
  }));
  corsApp.get("/resource", (_request, response) => response.json({ ok: true }));
  const corsServer = corsApp.listen(0, "127.0.0.1");
  await new Promise(resolve => corsServer.once("listening", resolve));
  const origin = `http://127.0.0.1:${corsServer.address().port}`;
  try {
    const allowed = await fetch(`${origin}/resource`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://ecobin-preview.example",
        "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "authorization",
      },
    });
    assert.equal(allowed.status, 204);
    assert.equal(allowed.headers.get("access-control-allow-origin"), "https://ecobin-preview.example");
    assert.match(allowed.headers.get("access-control-allow-headers"), /authorization/i);

    const denied = await fetch(`${origin}/resource`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://unlisted-preview.example",
        "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "authorization",
      },
    });
    assert.equal(denied.headers.get("access-control-allow-origin"), null);
  } finally {
    await new Promise(resolve => corsServer.close(resolve));
  }
});
