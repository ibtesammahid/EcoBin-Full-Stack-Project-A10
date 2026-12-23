import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import type { Request, RequestHandler } from "express";
import { ObjectId, type Filter } from "mongodb";
import { connectDatabase } from "../db.js";
import { roles, type Role } from "../domain.js";

function authDebug(event: string, details: Record<string, unknown>) {
  // TEMP DEBUG (production 401 investigation): no tokens, credentials, or personal data.
  console.info("[auth-debug]", event, details);
}

export interface AuthenticatedUser {
  id: string;
  role: Role;
}

interface UserRecord {
  _id: string | ObjectId;
  role?: unknown;
  isActive?: unknown;
}

interface AuthDependencies {
  verifyToken: (token: string) => Promise<JWTPayload | null>;
  findUser: (id: string) => Promise<UserRecord | null>;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser;
    }
  }
}

function jwtSettings() {
  const issuer = process.env.BETTER_AUTH_URL;
  const audience = process.env.JWT_AUDIENCE ?? "ecobin-api";
  if (!issuer || !audience.trim()) throw new Error("Configure BETTER_AUTH_URL and JWT_AUDIENCE for API authentication.");

  const issuerUrl = new URL(issuer);
  const localHost = issuerUrl.hostname === "localhost" || issuerUrl.hostname === "127.0.0.1" || issuerUrl.hostname === "[::1]";
  if ((issuerUrl.protocol !== "https:" && !localHost) || issuerUrl.username || issuerUrl.password ||
      issuerUrl.search || issuerUrl.hash || issuerUrl.pathname !== "/") {
    throw new Error("BETTER_AUTH_URL must be a trusted HTTPS origin (HTTP is allowed for local development).");
  }

  return { issuer, audience, jwksUrl: new URL("/api/auth/jwks", issuerUrl.origin).toString() };
}

export function createJwtVerifier(settings: { issuer: string; audience: string; jwksUrl: string }) {
  const jwks = createRemoteJWKSet(new URL(settings.jwksUrl), { timeoutDuration: 5000 });
  return async (token: string): Promise<JWTPayload | null> => {
    try {
      const { payload } = await jwtVerify(token, jwks, {
        issuer: settings.issuer,
        audience: settings.audience,
        algorithms: ["EdDSA"],
        requiredClaims: ["sub", "exp", "iss", "aud"],
      });
      return payload;
    } catch {
      return null;
    }
  };
}

let verifier: ReturnType<typeof createJwtVerifier> | undefined;
let verifierJwksUrl: string | undefined;

async function verifyBetterAuthToken(token: string): Promise<JWTPayload | null> {
  const settings = jwtSettings();
  if (!verifier || verifierJwksUrl !== settings.jwksUrl) {
    verifierJwksUrl = settings.jwksUrl;
    verifier = createJwtVerifier(settings);
  }
  return verifier(token);
}

export function userIdFilter(id: string): Filter<UserRecord> {
  const matches: Filter<UserRecord>[] = [{ _id: id }];
  if (/^[a-f\d]{24}$/i.test(id)) matches.push({ _id: new ObjectId(id) });
  return { $or: matches };
}

async function findCurrentUser(id: string): Promise<UserRecord | null> {
  const { db } = await connectDatabase();
  return db.collection<UserRecord>("user").findOne(userIdFilter(id), { projection: { role: 1, isActive: 1 } });
}

function unauthorized(response: Parameters<RequestHandler>[1], message = "Authentication is required.") {
  response.status(401).json({ error: { code: "UNAUTHORIZED", message } });
}

export function createAuthenticate(dependencies: Partial<AuthDependencies> = {}): RequestHandler {
  const verifyToken = dependencies.verifyToken ?? verifyBetterAuthToken;
  const findUser = dependencies.findUser ?? findCurrentUser;

  return async (request, response, next) => {
    const authorization = request.get("authorization")?.trim();
    const token = authorization?.match(/^Bearer\s+(\S+)$/i)?.[1];
    if (!token) {
      unauthorized(response);
      return;
    }

    let payload: JWTPayload | null;
    try {
      payload = await verifyToken(token);
    } catch (error) {
      next(error);
      return;
    }
    if (!payload || typeof payload.sub !== "string" || !payload.sub) {
      unauthorized(response, "The access token is invalid or expired.");
      return;
    }

    const subject = payload.sub;
    const subjectIsObjectId = /^[a-f\d]{24}$/i.test(subject);

    let user: UserRecord | null;
    try {
      user = await findUser(subject);
    } catch (error) {
      next(error);
      return;
    }
    if (!user) {
      // TEMP DEBUG (production 401 investigation): safe metadata only.
      authDebug("user_lookup_miss", {
        NODE_ENV: process.env.NODE_ENV ?? null,
        VERCEL_ENV: process.env.VERCEL_ENV ?? null,
        databaseName: (await connectDatabase()).db.databaseName,
        subjectType: typeof subject,
        subjectIsObjectId,
        userLookupSuccess: false,
      });
      unauthorized(response, "The account for this access token no longer exists.");
      return;
    }
    if (user.isActive !== true || !roles.includes(user.role as Role)) {
      response.status(403).json({ error: { code: "FORBIDDEN", message: "This account cannot access the API." } });
      return;
    }

    request.authUser = { id: payload.sub, role: user.role as Role };
    next();
  };
}

export const authenticate = createAuthenticate();

export function authenticatedUserId(request: Request): string {
  if (!request.authUser) throw new Error("Authentication middleware must run before this handler.");
  return request.authUser.id;
}

export function requireRole(...allowedRoles: Role[]): RequestHandler {
  return (request, response, next) => {
    if (!request.authUser) {
      unauthorized(response);
      return;
    }
    if (!allowedRoles.includes(request.authUser.role)) {
      response.status(403).json({ error: { code: "FORBIDDEN", message: "This role cannot access the resource." } });
      return;
    }
    next();
  };
}
