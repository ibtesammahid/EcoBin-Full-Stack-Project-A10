import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth";
import { dashboardPath, type DashboardRole } from "@/lib/dashboard-path";

export async function requireDashboardRole(requiredRole: DashboardRole) {
  const requestHeaders = await headers();
  const { auth } = await getAuth();
  const session = await auth.api.getSession({ headers: requestHeaders });
  const user = session?.user;

  if (!user || user.isActive !== true) redirect("/login");
  const destination = dashboardPath(user.role);
  if (destination === "/login") redirect("/login");
  if (user.role !== requiredRole) redirect(destination);

  return user;
}
