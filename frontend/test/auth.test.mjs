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

test("operator creation, login, duplicate email and inactive access", { skip: !mongoUri && "Set AUTH_TEST_MONGODB_URI to a disposable MongoDB replica set." }, async () => {
  const suffix = randomBytes(8).toString("hex");
  const dbName = `ecobin_operator_test_${suffix}`;
  process.env.MONGODB_URI = mongoUri;
  process.env.MONGODB_DB_DEV = dbName;
  process.env.MONGODB_DB_PROD = `${dbName}_prod`;
  process.env.BETTER_AUTH_URL = baseURL;
  process.env.BETTER_AUTH_SECRET = randomBytes(32).toString("base64url");
  process.env.JWT_AUDIENCE = "ecobin-auth-test";
  delete process.env.GOOGLE_CLIENT_ID;
  delete process.env.GOOGLE_CLIENT_SECRET;

  const { openAuth } = await import("../src/lib/auth.ts");
  const { OperatorProvisioningError, provisionOperatorForAdmin } = await import("../src/lib/operator-provisioning.ts");
  const password = "A-strong-password-123";
  const adminEmail = `admin-${suffix}@example.test`;
  const adminRuntime = await openAuth(adminEmail, "ADMIN", false);
  let operatorRuntime;

  function request(runtime, path, { method = "GET", body, cookie } = {}) {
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
    const adminSignUp = await request(adminRuntime, "/sign-up/email", {
      method: "POST", body: { name: "Test Admin", email: adminEmail, phone: "+15551234567", password, confirmPassword: password },
    });
    assert.equal(adminSignUp.status, 200);
    assert.equal((await adminSignUp.json()).user.role, "ADMIN");

    const adminSignIn = await request(adminRuntime, "/sign-in/email", { method: "POST", body: { email: adminEmail, password } });
    assert.equal(adminSignIn.status, 200);
    const session = await adminRuntime.auth.api.getSession({ headers: { cookie: cookieFrom(adminSignIn) } });
    assert.equal(session?.user.role, "ADMIN");

    const operatorEmail = `operator-${suffix}@example.test`;
    const operator = await provisionOperatorForAdmin(session.user, {
      name: "Test Operator", email: operatorEmail, phone: "+15557654321", password, confirmPassword: password,
    });
    assert.equal(operator.role, "OPERATOR");

    await assert.rejects(provisionOperatorForAdmin(session.user, {
      name: "Duplicate Operator", email: operatorEmail.toUpperCase(), phone: "+15557654321", password, confirmPassword: password,
    }), error => error instanceof OperatorProvisioningError && error.status === 409 && error.code === "EMAIL_EXISTS");

    operatorRuntime = await openAuth();
    const customerEmail = `customer-${suffix}@example.test`;
    const customer = await request(operatorRuntime, "/sign-up/email", {
      method: "POST", body: { name: "Test Customer", email: customerEmail, phone: "+15551234567", password, confirmPassword: password },
    });
    assert.equal(customer.status, 200);
    let cookie = cookieFrom(customer);
    for (const [email, role] of [[adminEmail, "ADMIN"], [customerEmail, "CUSTOMER"], [operatorEmail, "OPERATOR"]]) {
      const previous = cookie;
      const logout = await request(operatorRuntime, "/sign-out", { method: "POST", body: {}, cookie });
      assert.equal(logout.status, 200);
      const login = await request(operatorRuntime, "/sign-in/email", { method: "POST", body: { email, password } });
      assert.equal(login.status, 200);
      cookie = cookieFrom(login);
      const verify = cookie => operatorRuntime.auth.api.getSession({ headers: { cookie }, query: { disableCookieCache: true } });
      assert.equal(await verify(previous), null);
      const current = await verify(cookie);
      assert.equal(current.user.email, email);
      assert.equal(current.user.role, role);
    }
    const operatorLogin = await request(operatorRuntime, "/sign-in/email", { method: "POST", body: { email: operatorEmail, password } });
    assert.equal(operatorLogin.status, 200);
    assert.equal((await operatorLogin.json()).user.role, "OPERATOR");

    await operatorRuntime.db.collection("user").updateOne({ email: operatorEmail }, { $set: { isActive: false } });
    const inactiveLogin = await request(operatorRuntime, "/sign-in/email", { method: "POST", body: { email: operatorEmail, password } });
    assert.notEqual(inactiveLogin.status, 200, "deactivated operators must not establish sessions");
  } finally {
    if (operatorRuntime) await operatorRuntime.db.dropDatabase();
    else await adminRuntime.db.dropDatabase();
    await adminRuntime.client.close();
    if (operatorRuntime) await operatorRuntime.client.close();
  }
});
