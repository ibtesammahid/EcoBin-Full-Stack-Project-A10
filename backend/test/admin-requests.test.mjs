import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "node:http";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { seedRequest } from "./support/memory.mjs";
import { app } from "../src/app.ts";
import { connectDatabase } from "../src/db.ts";

test("admin review filters requests and transfers access and notifications atomically", {skip: !process.env.ADMIN_REVIEW_TEST_MONGODB_URI}, async () => {
  const pair = await generateKeyPair("EdDSA");
  const jwk = await exportJWK(pair.publicKey);
  const keys = createServer((_req,res) => res.writeHead(200,{"Content-Type":"application/json"}).end(JSON.stringify({keys:[{...jwk,kid:"test",alg:"EdDSA"}]})));
  keys.listen(0,"127.0.0.1"); await once(keys,"listening");
  const issuer = "http://127.0.0.1:"+keys.address().port;
  Object.assign(process.env,{MONGODB_URI:process.env.ADMIN_REVIEW_TEST_MONGODB_URI,NODE_ENV:"test",MONGODB_DB_DEV:"review_"+randomUUID(),BETTER_AUTH_URL:issuer,JWT_AUDIENCE:"tracking"});
  const {db,client,collections} = await connectDatabase();
  const server = app.listen(0,"127.0.0.1"); await once(server,"listening");

  const base = "http://127.0.0.1:" + server.address().port + "/api";
  try {
    const tokens = {};
    for (const [id,role] of [["admin","ADMIN"],["customer-1","CUSTOMER"],["previous","OPERATOR"],["next","OPERATOR"],["inactive","OPERATOR"]]) {
      await db.collection("user").insertOne({_id:id, name:id, role, isActive:id !== "inactive"});
      tokens[id] = await new SignJWT({}).setProtectedHeader({kid:"test",alg:"EdDSA"})
        .setSubject(id).setIssuer(issuer).setAudience("tracking").setExpirationTime("5m").sign(pair.privateKey);
    }
    const request = seedRequest();
    await collections.collectionRequests.insertOne(request);
    const list = "/admin/requests";
    const detail = list + "/" + request._id;
    const operatorPath = "/collection-requests/" + request._id;
    const call = (path, user="admin", body) => fetch(base+path, {
      method: body ? "PATCH" : "GET", headers: {Authorization:"Bearer "+tokens[user], "Content-Type":"application/json"},
      body: body ? JSON.stringify(body) : undefined,
    });
    assert.equal((await call(list, "customer-1")).status,403);
    assert.equal((await call(detail, "previous")).status,403);
    const result = await (await call(list+"?q=Casey&paymentStatus=UNPAID&status=REQUESTED&sort=oldest&pageSize=1")).json();
    assert.equal(result.requests[0]._id, String(request._id));
    assert.equal((await (await call(list+"?paymentStatus=PAID")).json()).total, 0);
    const act = (action, fields={}) => call(detail, "admin", {action,...fields});
    assert.equal((await act("approve", {operatorId:"inactive"})).status,422);
    assert.equal((await act("approve", {operatorId:"previous"})).status,200);
    assert.equal((await call(operatorPath, "previous")).status,200);
    assert.equal((await act("reassign", {operatorId:"inactive"})).status,422);
    assert.equal((await act("reassign", {operatorId:"next"})).status,200);
    assert.equal((await call(operatorPath, "previous")).status,404);
    assert.equal((await call(operatorPath, "next")).status,200);
    assert.equal((await (await call(detail)).json()).operatorName,"next");
    assert.deepEqual((await collections.notifications.distinct("userId",{title:"Pickup reassigned"})).sort(), ["customer-1","next","previous"]);
    assert.equal((await act("reject")).status,400);
    assert.equal((await act("reject",{reason:"Outside service area"})).status,200);
    assert.equal((await (await call(detail)).json()).rejectionReason,"Outside service area");
    assert.equal((await act("cancel")).status,409);
  } finally {
    await Promise.all([server,keys].map(s=>new Promise(resolve=>s.close(resolve))));
    await db.dropDatabase();
    await client.close();
  }
});
