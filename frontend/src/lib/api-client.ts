import { authClient } from "@/lib/auth-client";

const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000";

export class ApiAuthenticationError extends Error {
  constructor(message = "Sign in again to continue.") {
    super(message);
    this.name = "ApiAuthenticationError";
  }
}

export async function apiFetch(path: string, init: RequestInit = {}) {
  if (!path.startsWith("/") || path.startsWith("//")) throw new TypeError("API paths must be relative to the configured API origin.");
  const base = new URL(apiBaseUrl);
  const target = new URL(path, base);
  if (target.origin !== base.origin) throw new TypeError("API requests must use the configured API origin.");

  const tokenResult = await authClient.$fetch("/token", { method: "GET" });
  const token = (tokenResult.data as { token?: string } | null)?.token;
  if (tokenResult.error || !token) throw new ApiAuthenticationError();

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (init.body !== undefined && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");

  // Deliberately do not retry on 401: callers can surface expiry and require a fresh user action.
  return fetch(target, { ...init, credentials: "omit", headers });
}
