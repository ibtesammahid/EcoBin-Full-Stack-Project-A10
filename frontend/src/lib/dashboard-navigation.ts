import type { DashboardRole } from "./dashboard-path.ts";

export interface DashboardNavItem {
  href: string;
  label: string;
  icon: "dashboard" | "pickup" | "requests" | "payments" | "recycling" | "categories" | "operators" | "areas" | "centers" | "profile";
}

export function isNavigationActive(pathname: string, href: string) {
  return pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`));
}

export const dashboardNavigation: Record<DashboardRole, readonly DashboardNavItem[]> = {
  CUSTOMER: [
    { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
    { href: "/dashboard/request-pickup", label: "Request pickup", icon: "pickup" },
    { href: "/dashboard/requests", label: "Requests", icon: "requests" },
    { href: "/dashboard/payments", label: "Payments", icon: "payments" },
    { href: "/dashboard/profile", label: "Profile", icon: "profile" },
  ],
  OPERATOR: [
    { href: "/operator/dashboard", label: "Dashboard", icon: "dashboard" },
    { href: "/operator/requests", label: "Requests", icon: "requests" },
    { href: "/operator/recycling", label: "Recycling", icon: "recycling" },
    { href: "/operator/profile", label: "Profile", icon: "profile" },
  ],
  ADMIN: [
    { href: "/admin/dashboard", label: "Dashboard", icon: "dashboard" },
    { href: "/admin/categories", label: "Categories", icon: "categories" },
    { href: "/admin/operators", label: "Operators", icon: "operators" },
    { href: "/admin/areas", label: "Areas", icon: "areas" },
    { href: "/admin/requests", label: "Requests", icon: "requests" },
    { href: "/admin/recycling-centers", label: "Recycling centers", icon: "centers" },
    { href: "/admin/profile", label: "Profile", icon: "profile" },
  ],
};
