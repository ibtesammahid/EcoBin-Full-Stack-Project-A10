import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { ObjectId } from "mongodb";
import { matchesImage, forwardImage } from "../src/routes/uploads.ts";
import { profileChanges } from "../src/routes/profile.ts";
import { app } from "../src/app.ts";
import { connectDatabase } from "../src/db.ts";

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=", "base64");
const url = "https://i.ibb.co/test/avatar.png";

test("validates file signatures, MIME and the provider response", async () => {
  assert(matchesImage(png, "image/png"));
  assert(!matchesImage(png, "image/jpeg"));
  assert(!matchesImage(png.subarray(0, 8), "image/png"));
  assert(!matchesImage(Buffer.from("not an image"), "image/webp"));
  const uploaded = await forwardImage(png, "image/png", "fixture", async (_url, init) => {
    assert.equal(init.method, "POST");
    const image = init.body.get("image");
    assert.equal(image.type, "image/png");
    assert.deepEqual(Buffer.from(await image.arrayBuffer()), png);
    return Response.json({ success: true, data: { url } });
  });
  assert.equal(uploaded, url);
  for (const response of [new Response(null, { status: 502 }), Response.json({ success: false }), Response.json({ success: true, data: {} })]) {
    await assert.rejects(forwardImage(png, "image/png", "fixture", async () => response));
  }
});

test("profile changes allow only editable fields", () => {
  for (const body of [{ role: "ADMIN" }, { email: "other@example.test" }, { isActive: true }, { image: "invalid" }, {}, { phone: "abc" }]) {
    assert.throws(() => profileChanges(body));
  }
  assert.deepEqual(profileChanges({ name: " Customer Name ", image: null }), { name: "Customer Name", image: null });
});

test("JWT-protected upload and profile persist across fresh HTTP reads", { skip: !process.env.PROFILE_TEST_MONGODB_URI }, async () => {
  const key = await generateKeyPair("EdDSA");
  const publicKey = await exportJWK(key.publicKey);
  const issuerServer = createServer((_req, res) => {
    res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ keys: [{ ...publicKey, kid: "test", alg: "EdDSA" }] }));
  });
  issuerServer.listen(0, "127.0.0.1");
  await once(issuerServer, "listening");
  const issuer = "http://127.0.0.1:" + issuerServer.address().port;
  Object.assign(process.env, {
    MONGODB_URI: process.env.PROFILE_TEST_MONGODB_URI, NODE_ENV: "test",
    MONGODB_DB_DEV: "ecobin_profile_test_" + randomUUID().replaceAll("-", ""),
    BETTER_AUTH_URL: issuer, IMGBB_API_KEY: "fixture", JWT_AUDIENCE: "profile-test",
  });
  const { db, client } = await connectDatabase();
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port;
  const originalFetch = globalThis.fetch;
  let failHosting = false;
  globalThis.fetch = (target, options) => String(target) === "https://api.imgbb.com/1/upload"
    ? Promise.resolve(failHosting ? new Response(null, { status: 500 }) : Response.json({ success: true, data: { url } }))
    : originalFetch(target, options);
  try {
    const id = new ObjectId();
    await db.collection("user").insertOne({ _id: id, name: "Original", email: "owner@example.test", role: "CUSTOMER", isActive: true });
    const token = await new SignJWT({}).setProtectedHeader({ alg: "EdDSA", kid: "test" }).setSubject(String(id))
      .setIssuer(issuer).setAudience("profile-test").setExpirationTime("2m").sign(key.privateKey);
    const headers = { Authorization: "Bearer " + token };
    const profile = base + "/api/users/me";
    const upload = base + "/api/uploads/image";
    const send = (bytes, type) => fetch(upload, { method: "POST", headers: { ...headers, "Content-Type": type }, body: bytes });
    const patch = body => fetch(profile, { method: "PATCH", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    assert.equal((await fetch(profile)).status, 401);
    assert.equal((await fetch(upload, { method: "POST" })).status, 401);
    assert.equal((await send(png, "image/jpeg")).status, 400);
    assert.equal((await send(png, "text/plain")).status, 415);
    assert.equal((await send(Buffer.alloc(5 * 1024 * 1024 + 1), "image/png")).status, 413);
    failHosting = true;
    assert.equal((await send(png, "image/png")).status, 502);
    assert.equal(await db.collection("imageUploads").countDocuments({}), 0);
    failHosting = false;
    const success = await send(png, "image/png");
    assert.equal(success.status, 201);
    assert.deepEqual(await success.json(), { url });
    for (const field of [{ role: "ADMIN" }, { email: "other@example.test" }]) {
      assert.equal((await patch({ name: "Unwanted", ...field })).status, 400);
    }
    assert.equal((await patch({ name: "Updated", phone: "+8801712345678", image: url })).status, 200);
    assert.deepEqual(await (await fetch(profile, { headers })).json(), {
      name: "Updated", phone: "+8801712345678", image: url, email: "owner@example.test", role: "CUSTOMER",
    });
    assert.equal((await patch({ image: null })).status, 200);
    assert.equal((await db.collection("user").findOne({ _id: id })).image, null);
  } finally {
    globalThis.fetch = originalFetch;
    await Promise.all([server, issuerServer].map(s => new Promise(resolve => s.close(resolve))));
    await db.dropDatabase();
    await client.close();
  }
});
