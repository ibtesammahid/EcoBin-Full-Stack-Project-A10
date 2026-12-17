import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { once } from "node:events";
import { after, before, test } from "node:test";
import express from "express";
import { app } from "../src/app.ts";
import { databaseName } from "../src/db.ts";
import { requestStatuses } from "../src/domain.ts";
import { handleError } from "../src/http/errors.ts";
import { businessId, enumValue, objectFields, validateBody } from "../src/http/validation.ts";

let server;
let origin;

before(async () => {
  // Exercise the shared middleware without publishing a business route.
  const fixture = express();
  fixture.post("/validate", express.json(), validateBody(input => {
    const fields = objectFields(input, ["requestId", "status"]);
    return {
      requestId: businessId(fields.requestId, "requestId"),
      status: enumValue(fields.status, "status", requestStatuses),
    };
  }), (_req, res) => res.json(res.locals.validatedBody));
  fixture.get("/failure", () => { throw new Error("private diagnostic"); });
  fixture.use(handleError);
  fixture.use(app);
  server = fixture.listen(0, "127.0.0.1");
  await once(server, "listening");
  origin = "http://127.0.0.1:" + server.address().port;
});
after(() => new Promise(resolve => server.close(resolve)));

test("accepts valid business IDs and statuses and rejects invalid fields", async () => {
  const id = "0123456789abcdef01234567";
  for (const [body, invalidField] of [
    [{ requestId: id, status: "PAID" }, null],
    [{ requestId: id, status: "UNKNOWN" }, "status"],
    [{ requestId: "invalid", status: "PAID" }, "requestId"],
    [{ admin: true }, "body"],
    [[], "body"],
  ]) {
    const response = await fetch(origin + "/validate", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    assert.equal(response.status, invalidField ? 400 : 200);
    const payload = await response.json();
    if (invalidField) {
      assert.equal(payload.error.field, invalidField);
      assert.equal(payload.error.code, "INVALID_INPUT");
    } else {
      assert.deepEqual(payload, body);
    }
  }
});

test("API errors use JSON and omit private diagnostics and malformed input", async () => {
  for (const [path, options, status, code] of [
    ["/missing", {}, 404, "NOT_FOUND"],
    ["/failure", {}, 500, "INTERNAL_ERROR"],
    ["/api/health", { method: "POST", headers: { "Content-Type": "application/json" }, body: '{"private diagnostic"' }, 400, "INVALID_JSON"],
  ]) {
    const response = await fetch(origin + path, options);
    assert.equal(response.status, status);
    const body = await response.json();
    assert.equal(body.error.code, code);
    assert.doesNotMatch(JSON.stringify(body), /private diagnostic|stack/);
  }
});

test("development and production select separate databases", () => {
  const names = { MONGODB_DB_DEV: "test_dev", MONGODB_DB_PROD: "test_prod" };
  assert.equal(databaseName(names), "test_dev");
  assert.equal(databaseName({ ...names, NODE_ENV: "production" }), "test_prod");
  assert.throws(() => databaseName({ ...names, MONGODB_DB_DEV: "TEST_PROD" }));
});

test("startup fails before listening and redacts connection details", () => {
  for (const uri of ["", "mongodb://fixture:private-marker@127.0.0.1:1/?directConnection=true"]) {
    const result = spawnSync(process.execPath, ["--import", "tsx", "src/server.ts"], {
      env: { ...process.env, PORT: "0", MONGODB_URI: uri }, encoding: "utf8", timeout: 20000,
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Database startup failed/);
    assert.doesNotMatch(result.stdout + result.stderr, /listening on port|private-marker|mongodb:\/\//i);
  }
});
