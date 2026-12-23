import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { jwt } from "better-auth/plugins";
import { MongoClient } from "mongodb";
import { MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH, validName, validPhone } from "./account-rules.ts";

export async function openAuth(bootstrapEmail?: string, bootstrapRole: "ADMIN" | "OPERATOR" = "ADMIN", autoSignIn = true) {
  const env = process.env;
  const dev = env.MONGODB_DB_DEV ?? "ecobin_dev";
  const prod = env.MONGODB_DB_PROD ?? "ecobin_prod";
  if (!dev.trim() || !prod.trim() || dev.toLowerCase() === prod.toLowerCase() ||
      !env.MONGODB_URI || !env.BETTER_AUTH_URL || !env.BETTER_AUTH_SECRET || env.BETTER_AUTH_SECRET.length < 32) {
    throw new Error("Check the database and Better Auth environment variables.");
  }
  // Match backend database selection: Vercel preview/development must not use the production DB.
  const vercelEnv = env.VERCEL_ENV;
  const production = vercelEnv ? vercelEnv === "production" : env.NODE_ENV === "production";
  const client = new MongoClient(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  const db = client.db(production ? prod : dev);
  try {
    await db.collection("user").createIndex({ email: 1 }, { unique: true, name: "user_email_uidx" });
    const auth = betterAuth({
      appName: "ECOBIN",
      baseURL: env.BETTER_AUTH_URL,
      trustedOrigins: [env.BETTER_AUTH_URL, ...(env.CLIENT_URLS ?? "").split(",").map((v) => v.trim()).filter(Boolean)],
      secret: env.BETTER_AUTH_SECRET,
      database: mongodbAdapter(db, { client }),
      emailAndPassword: { enabled: true, autoSignIn, minPasswordLength: MIN_PASSWORD_LENGTH, maxPasswordLength: MAX_PASSWORD_LENGTH },
      account: { accountLinking: { enabled: false } },
      socialProviders: env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET ? {
        google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET },
      } : {},
      user: { additionalFields: {
        role: { type: "string", input: false, defaultValue: "CUSTOMER" },
        isActive: { type: "boolean", input: false, defaultValue: true },
        phone: { type: "string", required: false },
      } },
      hooks: { before: createAuthMiddleware(async ctx => {
        const body = ctx.body;
        if (ctx.path !== "/sign-up/email" && ctx.path !== "/update-user") return;
        if (body && ("role" in body || "isActive" in body)) {
          throw new APIError("BAD_REQUEST", { message: "Account permissions cannot be changed here." });
        }
        const signup = ctx.path === "/sign-up/email";
        if ((signup || body?.name !== undefined) && !validName(body?.name)) {
          throw new APIError("BAD_REQUEST", { message: "Enter a full name of 2 to 100 characters." });
        }
        if ((signup || body?.phone !== undefined) && !validPhone(body?.phone)) {
          throw new APIError("BAD_REQUEST", { message: "Enter a phone number with 7 to 15 digits." });
        }
        if (signup && (typeof body?.password !== "string" || body.password !== body.confirmPassword)) {
          throw new APIError("BAD_REQUEST", { message: "Passwords must match." });
        }
      }) },
      databaseHooks: {
        user: { create: { before: async user => ({
          data: { ...user, role: bootstrapEmail === user.email ? bootstrapRole : "CUSTOMER", isActive: true },
        }) } },
        session: { create: { before: async (session, ctx) => {
          const user = await ctx?.context.internalAdapter.findUserById(session.userId);
          if (!user || !("isActive" in user) || user.isActive !== true) {
            throw new APIError("FORBIDDEN", { message: "Sign-in is unavailable for this account." });
          }
        } } },
      },
      plugins: [jwt({
        disableSettingJwtHeader: true,
        jwt: {
          issuer: env.BETTER_AUTH_URL,
          audience: env.JWT_AUDIENCE ?? "ecobin-api",
          expirationTime: "15m",
          definePayload: ({ user }) => {
            if (user.isActive !== true || !validPhone(user.phone)) {
              throw new APIError("FORBIDDEN", { message: "An active account with a phone number is required." });
            }
            return { role: user.role };
          },
        },
      })],
    });
    return { auth, db, client };
  } catch (error) {
    await client.close();
    throw error;
  }
}

const runtime = globalThis as typeof globalThis & { ecobinAuth?: ReturnType<typeof openAuth> };
export function getAuth() {
  runtime.ecobinAuth ??= openAuth().catch((error: unknown) => {
    delete runtime.ecobinAuth;
    throw error;
  });
  return runtime.ecobinAuth;
}

