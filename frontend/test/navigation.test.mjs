import assert from "node:assert/strict";
import { test } from "node:test";
import { dashboardNavigation, isNavigationActive } from "../src/lib/dashboard-navigation.ts";
import { dashboardPath, profilePath } from "../src/lib/dashboard-path.ts";

test("each account role maps to its dashboard and profile route", () => {
  assert.equal(dashboardPath("CUSTOMER"), "/dashboard");
  assert.equal(profilePath("CUSTOMER"), "/dashboard/profile");
  assert.equal(dashboardPath("OPERATOR"), "/operator/dashboard");
  assert.equal(profilePath("OPERATOR"), "/operator/profile");
  assert.equal(dashboardPath("ADMIN"), "/admin/dashboard");
  assert.equal(profilePath("ADMIN"), "/admin/profile");
  assert.equal(dashboardPath("UNKNOWN"), "/login");
});

test("role navigation contains only the requested workspace routes", () => {
  assert.deepEqual(dashboardNavigation.CUSTOMER.map(item => item.href), [
    "/dashboard", "/dashboard/request-pickup", "/dashboard/requests", "/dashboard/payments", "/dashboard/profile",
  ]);
  assert.deepEqual(dashboardNavigation.OPERATOR.map(item => item.href), [
    "/operator/dashboard", "/operator/requests", "/operator/recycling", "/operator/profile",
  ]);
  assert.deepEqual(dashboardNavigation.ADMIN.map(item => item.href), [
    "/admin/dashboard", "/admin/categories", "/admin/operators", "/admin/areas", "/admin/requests",
    "/admin/recycling-centers", "/admin/profile",
  ]);
});

test("sidebar active state follows the current route without marking the dashboard for every child", () => {
  assert.equal(isNavigationActive("/dashboard/requests", "/dashboard/requests"), true);
  assert.equal(isNavigationActive("/dashboard/requests", "/dashboard"), false);
  assert.equal(isNavigationActive("/admin/recycling-centers/123", "/admin/recycling-centers"), true);
});
