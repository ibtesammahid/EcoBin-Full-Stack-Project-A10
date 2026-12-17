export type DashboardRole = "CUSTOMER" | "OPERATOR" | "ADMIN";

export function dashboardPath(role: unknown) {
  switch (role) {
    case "CUSTOMER": return "/dashboard";
    case "OPERATOR": return "/operator/dashboard";
    case "ADMIN": return "/admin/dashboard";
    default: return "/login";
  }
}

export function profilePath(role: unknown) {
  switch (role) {
    case "CUSTOMER": return "/dashboard/profile";
    case "OPERATOR": return "/operator/profile";
    case "ADMIN": return "/admin/profile";
    default: return "/login";
  }
}
