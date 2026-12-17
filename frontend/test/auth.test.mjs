import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";

const mongoUri = process.env.AUTH_TEST_MONGODB_URI;
const baseURL = "http://localhost:3000";

test("account creation, roles, and session lifecycle", { skip: !mongoUri && "Set AUTH_TEST_MONGODB_URI to a disposable MongoDB replica set." }, async () => {
  const suffix = randomBytes(8).toString("hex");
  const dbName = `ecobin_auth_test_${suffix}`;
  process.env.MONGODB_URI = mongoUri;
  process.env.MONGODB_DB_DEV = dbName;
  process.env.MONGODB_DB_PROD = `${dbName}_prod`;
  process.env.BETTER_AUTH_URL = baseURL;
  process.env.BETTER_AUTH_SECRET = randomBytes(32).toString("base64url");
  process.env.JWT_AUDIENCE = "ecobin-auth-test";
  delete process.env.GOOGLE_CLIENT_ID;
  delete process.env.GOOGLE_CLIENT_SECRET;

  const { openAuth } = await import("../src/lib/auth.ts");
  const runtime = await openAuth();
  const email = `customer-${suffix}@example.test`;
  const password = "A-strong-password-123";
  const userBody = { name: "Test Customer", email, phone: "+15551234567", password, confirmPassword: password };

  function request(path, { method = "GET", body, cookie } = {}) {
    const headers = { origin: baseURL };
    if (body !== undefined) headers["content-type"] = "application/json";
    if (cookie) headers.cookie = cookie;
    return runtime.auth.handler(new Request(`${baseURL}/api/auth${path}`, {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }));
  }

  function cookieFrom(response) {
    return response.headers.getSetCookie().map(value => value.split(";", 1)[0]).join("; ");
  }

  try {
    for (const [index, fields] of [{ role: "ADMIN" }, { isActive: false }].entries()) {
      const injectedEmail = `injected-${index}-${suffix}@example.test`;
      const response = await request("/sign-up/email", {
        method: "POST",
        body: { ...userBody, email: injectedEmail, ...fields },
      });
      assert.equal(response.status, 400, `should reject ${Object.keys(fields)[0]} during signup`);
      assert.equal(await runtime.db.collection("user").countDocuments({ email: injectedEmail }), 0);
    }

    const signup = await request("/sign-up/email", { method: "POST", body: userBody });
    assert.equal(signup.status, 200);
    const account = await signup.json();
    assert.equal(account.user.role, "CUSTOMER");
    assert.equal(account.user.isActive, true);
    const cookie = cookieFrom(signup);
    assert.ok(cookie, "signup should establish a session");

    const duplicate = await request("/sign-up/email", {
      method: "POST",
      body: { ...userBody, email: email.toUpperCase() },
    });
    assert.equal(duplicate.status, 422, "email uniqueness is case-insensitive");

    for (const fields of [{ role: "ADMIN" }, { isActive: false }]) {
      const response = await request("/update-user", { method: "POST", body: fields, cookie });
      assert.equal(response.status, 400, `should reject ${Object.keys(fields)[0]} updates`);
    }

    const refreshedSession = await request("/get-session", { cookie });
    assert.equal(refreshedSession.status, 200);
    assert.equal((await refreshedSession.json()).user.id, account.user.id);

    const logout = await request("/sign-out", { method: "POST", body: {}, cookie });
    assert.equal(logout.status, 200);
    const afterLogout = await request("/get-session", { cookie });
    assert.equal(await afterLogout.json(), null, "logout should invalidate the session");

    await runtime.db.collection("user").updateOne({ email }, { $set: { isActive: false } });
    const inactiveSignin = await request("/sign-in/email", {
      method: "POST",
      body: { email, password },
    });
    assert.notEqual(inactiveSignin.status, 200, "inactive users must not establish sessions");
  } finally {
    await runtime.db.dropDatabase();
    await runtime.client.close();
  }
});
