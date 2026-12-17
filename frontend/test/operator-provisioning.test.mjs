import assert from "node:assert/strict";
import { test } from "node:test";
import { OperatorProvisioningError, provisionOperatorForAdmin } from "../src/lib/operator-provisioning.ts";

const validInput = {
  name: "Test Operator",
  email: "operator@example.test",
  phone: "+15550101234",
  password: "Strong-test-password-2026",
  confirmPassword: "Strong-test-password-2026",
};

test("operator creation requires an active ADMIN before database access", async () => {
  for (const admin of [
    { role: "CUSTOMER", isActive: true },
    { role: "OPERATOR", isActive: true },
    { role: "ADMIN", isActive: false },
  ]) {
    await assert.rejects(provisionOperatorForAdmin(admin, validInput), error =>
      error instanceof OperatorProvisioningError && error.status === 403 && error.code === "FORBIDDEN",
    );
  }
});

test("operator creation manually validates registration fields", async () => {
  const admin = { role: "ADMIN", isActive: true };
  for (const input of [
    { ...validInput, email: "not-an-email" },
    { ...validInput, phone: "invalid" },
    { ...validInput, password: "short" },
    { ...validInput, confirmPassword: "different" },
  ]) {
    await assert.rejects(provisionOperatorForAdmin(admin, input), error =>
      error instanceof OperatorProvisioningError && error.status === 400 && error.code === "INVALID_INPUT",
    );
  }
});
