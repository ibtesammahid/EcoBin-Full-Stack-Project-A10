import assert from "node:assert/strict";
import { test } from "node:test";
import { OperatorProvisioningError, provisionOperatorForAdmin } from "../src/lib/operator-provisioning.ts";

const cloudinaryImage = "https://res.cloudinary.com/ecobin-test/image/upload/v1/operators/avatar.png";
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
    { ...validInput, image: "https://example.com/avatar.png" },
  ]) {
    await assert.rejects(provisionOperatorForAdmin(admin, input), error =>
      error instanceof OperatorProvisioningError && error.status === 400 && error.code === "INVALID_INPUT",
    );
  }
});

async function withBaseURL(run) {
  const previous = process.env.BETTER_AUTH_URL;
  process.env.BETTER_AUTH_URL = "http://localhost:3000";
  try {
    return await run();
  } finally {
    if (previous === undefined) delete process.env.BETTER_AUTH_URL;
    else process.env.BETTER_AUTH_URL = previous;
  }
}

function fakeAuth({ existingEmails = [], authStatus = 200 } = {}) {
  const calls = { openAuth: [], signUp: [] };
  const openAuth = async (email, role, autoSignIn) => {
    calls.openAuth.push({ email, role, autoSignIn });
    const users = new Map(existingEmails.map(value => [value.toLowerCase(), { id: "existing", email: value }]));
    return {
      auth: {
        handler: async request => {
          const body = await request.json();
          calls.signUp.push({ url: request.url, body });
          if (authStatus === 422 || users.has(body.email.toLowerCase())) {
            return new Response(JSON.stringify({ error: "email exists" }), { status: 422 });
          }
          const user = { id: "created-operator", name: body.name, email: body.email, phone: body.phone, role: "OPERATOR", image: body.image ?? null };
          users.set(body.email.toLowerCase(), user);
          return new Response(JSON.stringify({ user }), { status: 200, headers: { "Content-Type": "application/json" } });
        },
      },
      db: {
        collection: name => ({
          findOne: async filter => {
            if (name === "user" && typeof filter.email === "string") return users.get(filter.email.toLowerCase()) ?? null;
            if (name === "imageUploads" && filter.userId === "admin-id") return { _id: "upload" };
            return null;
          },
        }),
      },
      client: { close: async () => {} },
    };
  };
  return { calls, openAuth };
}

test("operator creation uses trusted server logic without an admin session swap", async () => {
  await withBaseURL(async () => {
    const { calls, openAuth } = fakeAuth();
    const result = await provisionOperatorForAdmin(
      { id: "admin-id", role: "ADMIN", isActive: true },
      { ...validInput, image: cloudinaryImage },
      { openAuth },
    );
    assert.equal(result.role, "OPERATOR");
    assert.equal(result.name, validInput.name);
    assert.deepEqual(calls.openAuth, [{ email: validInput.email, role: "OPERATOR", autoSignIn: false }]);
    assert.equal(calls.signUp.length, 1);
    assert.equal(calls.signUp[0].url, "http://localhost:3000/api/auth/sign-up/email");
    assert.equal(calls.signUp[0].body.role, undefined);
    assert.equal(calls.signUp[0].body.isActive, undefined);
    assert.equal(calls.signUp[0].body.phone, validInput.phone);
    assert.equal(calls.signUp[0].body.image, cloudinaryImage);
  });
});

test("duplicate operator emails are rejected before account creation", async () => {
  await withBaseURL(async () => {
    const { calls, openAuth } = fakeAuth({ existingEmails: ["operator@example.test"] });
    await assert.rejects(provisionOperatorForAdmin(
      { id: "admin-id", role: "ADMIN", isActive: true },
      validInput,
      { openAuth },
    ), error => error instanceof OperatorProvisioningError && error.status === 409 && error.code === "EMAIL_EXISTS");
    assert.equal(calls.signUp.length, 0);
  });
});
