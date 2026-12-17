"use client";

import { inferAdditionalFields, jwtClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import type { openAuth } from "./auth";

type Auth = Awaited<ReturnType<typeof openAuth>>["auth"];
export const authClient = createAuthClient({ plugins: [inferAdditionalFields<Auth>(), jwtClient()] });
