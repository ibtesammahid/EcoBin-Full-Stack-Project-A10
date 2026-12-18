import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, validImgBBImage, validName, validPhone } from "./account-rules.ts";
import { openAuth } from "./auth.ts";

export class OperatorProvisioningError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface OperatorRegistration {
  name: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  image?: string | null;
}

interface ProvisionRuntime {
  auth: { handler: (request: Request) => Promise<Response> };
  db: { collection: (name: string) => { findOne: (filter: Record<string, unknown>) => Promise<unknown | null> } };
  client: { close: () => Promise<void> };
}

type OpenAuthForProvisioning = (
  email?: string,
  role?: "ADMIN" | "OPERATOR",
  autoSignIn?: boolean,
) => Promise<ProvisionRuntime>;

export async function provisionOperatorForAdmin(
  admin: { id?: unknown; role?: unknown; isActive?: unknown },
  input: OperatorRegistration,
  dependencies: { openAuth?: OpenAuthForProvisioning } = {},
) {
  if (admin.role !== "ADMIN" || admin.isActive !== true) {
    throw new OperatorProvisioningError(403, "FORBIDDEN", "Only an active administrator can create operators.");
  }

  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const phone = input.phone.trim();
  if (!validName(name)) throw new OperatorProvisioningError(400, "INVALID_INPUT", "Enter a full name of 2 to 100 characters.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new OperatorProvisioningError(400, "INVALID_INPUT", "Enter a valid email address.");
  }
  if (!validPhone(phone)) throw new OperatorProvisioningError(400, "INVALID_INPUT", "Enter a phone number with 7 to 15 digits.");
  if (input.password.length < MIN_PASSWORD_LENGTH || input.password.length > MAX_PASSWORD_LENGTH) {
    throw new OperatorProvisioningError(400, "INVALID_INPUT", `Password must be ${MIN_PASSWORD_LENGTH} to ${MAX_PASSWORD_LENGTH} characters.`);
  }
  if (input.password !== input.confirmPassword) throw new OperatorProvisioningError(400, "INVALID_INPUT", "Passwords must match.");
  if (input.image !== undefined && input.image !== null && !validImgBBImage(input.image)) {
    throw new OperatorProvisioningError(400, "INVALID_INPUT", "Choose an uploaded ImgBB avatar.");
  }

  const openRuntime = dependencies.openAuth ?? (openAuth as OpenAuthForProvisioning);
  const runtime = await openRuntime(email, "OPERATOR", false);
  try {
    if (input.image) {
      if (typeof admin.id !== "string" || !await runtime.db.collection("imageUploads").findOne({ userId: admin.id, url: input.image, provider: "imgbb" })) {
        throw new OperatorProvisioningError(400, "INVALID_INPUT", "Choose an ImgBB image uploaded by this admin account.");
      }
    }
    if (await runtime.db.collection("user").findOne({ email })) {
      throw new OperatorProvisioningError(409, "EMAIL_EXISTS", "An account already uses this email.");
    }

    const baseURL = process.env.BETTER_AUTH_URL;
    if (!baseURL) throw new Error("BETTER_AUTH_URL is required.");
    const response = await runtime.auth.handler(new Request(new URL("/api/auth/sign-up/email", baseURL), {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: baseURL },
      body: JSON.stringify({ name, email, phone, password: input.password, confirmPassword: input.confirmPassword, ...(input.image ? { image: input.image } : {}) }),
    }));
    if (response.status === 422) throw new OperatorProvisioningError(409, "EMAIL_EXISTS", "An account already uses this email.");
    if (!response.ok) throw new Error("Better Auth could not create the operator account.");

    const result = await response.json() as { user?: { id?: string; name?: string; email?: string; role?: string } };
    if (!result.user?.id || result.user.role !== "OPERATOR") throw new Error("Operator role assignment did not complete.");
    return { id: result.user.id, name: result.user.name ?? name, email: result.user.email ?? email, role: "OPERATOR" as const };
  } finally {
    await runtime.client.close();
  }
}
