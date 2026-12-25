import { getAuth } from "../../../../lib/auth.ts";
import { OperatorProvisioningError, provisionOperatorForAdmin } from "../../../../lib/operator-provisioning.ts";

const allowedFields = new Set(["name", "email", "phone", "password", "confirmPassword", "image"]);

export async function POST(request: Request) {
  const baseURL = process.env.BETTER_AUTH_URL;
  if (!baseURL) return Response.json({ error: { code: "SERVICE_UNAVAILABLE", message: "Account service is not configured." } }, { status: 503 });

  let trustedOrigin: string;
  try {
    trustedOrigin = new URL(baseURL).origin;
  } catch {
    return Response.json({ error: { code: "SERVICE_UNAVAILABLE", message: "Account service is not configured." } }, { status: 503 });
  }
  if (request.headers.get("origin") !== trustedOrigin) {
    return Response.json({ error: { code: "FORBIDDEN", message: "Request origin is not allowed." } }, { status: 403 });
  }

  let session;
  try {
    const { auth } = await getAuth();
    session = await auth.api.getSession({ headers: request.headers, query: { disableCookieCache: true } });
  } catch {
    return Response.json({ error: { code: "SERVICE_UNAVAILABLE", message: "Account service is unavailable." } }, { status: 503 });
  }
  if (!session?.user) return Response.json({ error: { code: "UNAUTHORIZED", message: "Sign in to continue." } }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: { code: "INVALID_INPUT", message: "Supply a valid JSON object." } }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).some(key => !allowedFields.has(key))) {
    return Response.json({ error: { code: "INVALID_INPUT", message: "Supply only name, email, phone, password and optional image fields." } }, { status: 400 });
  }

  const fields = body as Record<string, unknown>;
  if (["name", "email", "phone", "password", "confirmPassword"].some(key => typeof fields[key] !== "string") ||
      ("image" in fields && fields.image !== null && typeof fields.image !== "string")) {
    return Response.json({ error: { code: "INVALID_INPUT", message: "Complete the required operator fields." } }, { status: 400 });
  }

  try {
    const operator = await provisionOperatorForAdmin(session.user, {
      name: fields.name as string,
      email: fields.email as string,
      phone: fields.phone as string,
      password: fields.password as string,
      confirmPassword: fields.confirmPassword as string,
      image: fields.image as string | null | undefined,
    });
    return Response.json({ operator, user: operator }, { status: 201 });
  } catch (error) {
    if (error instanceof OperatorProvisioningError) {
      return Response.json({ error: { code: error.code, message: error.message } }, { status: error.status });
    }
    return Response.json({ error: { code: "INTERNAL_ERROR", message: "Could not create the operator account." } }, { status: 500 });
  }
}
