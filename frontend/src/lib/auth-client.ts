"use client";

import { inferAdditionalFields, jwtClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import type { openAuth } from "./auth";

type Auth = Awaited<ReturnType<typeof openAuth>>["auth"];
export const authClient = createAuthClient({ plugins: [inferAdditionalFields<Auth>(), jwtClient()] });

export async function freshSession() {
  const result = await authClient.getSession({
    query: { disableCookieCache: true },
    fetchOptions: { cache: "no-store" },
  });
  if (result.error) throw new Error("Could not verify the session.");
  return result.data;
}
