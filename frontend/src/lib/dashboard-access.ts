import { headers } from "next/headers";
import { forbidden, unauthorized } from "next/navigation";
import { getAuth } from "@/lib/auth";
import { type DashboardRole } from "@/lib/dashboard-path";

export async function requireDashboardRole(requiredRole: DashboardRole) {
  const requestHeaders = await headers();
  const { auth } = await getAuth();
  const session = await auth.api.getSession({
    headers: requestHeaders,
    query: { disableCookieCache: true },
  });
  const user = session?.user;

  if (!user) unauthorized();
  if (user.isActive !== true || user.role !== requiredRole) forbidden();

  return user;
}
