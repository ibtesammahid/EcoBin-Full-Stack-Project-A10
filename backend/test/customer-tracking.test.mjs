import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "node:http";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { ObjectId } from "mongodb";
import { app } from "../src/app.ts";
import { connectDatabase } from "../src/db.ts";

test("customer tracking scopes reads and cancels only before collection", {skip: !process.env.TRACKING_TEST_MONGODB_URI}, async (t) => {
  const pair = await generateKeyPair("EdDSA");
  const jwk = await exportJWK(pair.publicKey);
  const keys = createServer((_req,res) => res.writeHead(200,{"Content-Type":"application/json"}).end(JSON.stringify({keys:[{...jwk,kid:"test",alg:"EdDSA"}]})));
  keys.listen(0,"127.0.0.1"); await once(keys,"listening");
  t.after(() => new Promise(resolve => keys.close(resolve)));
  const issuer = "http://127.0.0.1:"+keys.address().port;
  Object.assign(process.env,{MONGODB_URI:process.env.TRACKING_TEST_MONGODB_URI,NODE_ENV:"test",MONGODB_DB_DEV:"track_"+randomUUID().replaceAll("-", ""),BETTER_AUTH_URL:issuer,JWT_AUDIENCE:"tracking"});
  const {db,client,collections} = await connectDatabase();
  const server = app.listen(0,"127.0.0.1"); await once(server,"listening");
  const url = "http://127.0.0.1:"+server.address().port+"/api/requests/my";
  try {
    for (const [id,role] of [["owner","CUSTOMER"],["foreign","CUSTOMER"],["admin","ADMIN"],["operator","OPERATOR"]]) {
      await db.collection("user").insertOne({_id:id,name:id,role,isActive:true});
    }
    const token = await new SignJWT({}).setProtectedHeader({kid:"test",alg:"EdDSA"}).setSubject("owner").setIssuer(issuer).setAudience("tracking").setExpirationTime("5m").sign(pair.privateKey);
    const read = (path,method="GET") => fetch(url+path,{method,headers:{Authorization:"Bearer "+token}});
    const make = async (number, customerId,status,day) => (await collections.collectionRequests.insertOne({
      requestNumber:number, customerId,status,operatorId:"operator",createdAt:new Date(2026,0,day),statusHistory:[],items:[],paymentStatus:"UNPAID",
    })).insertedId;
    const own = await make("ECO-001","owner","SCHEDULED",1);
    const collected = await make("ECO-002","owner","COLLECTED",2);
    const foreign = await make("ECO-003","foreign","REQUESTED",3);
    assert.equal((await read("/"+foreign)).status,404);
    assert.equal((await read("/"+foreign+"/cancel","PATCH")).status,404);
    const list = await (await read("?q=eco&pageSize=1&sort=oldest")).json();
    assert.equal(list.total,2);
    assert.equal(list.requests[0]._id,String(own));
    assert.equal((await (await read("?status=COLLECTED")).json()).total,1);
    await make("FOREIGN-MATCH", "foreign", "SCHEDULED", 1);
    const ownMatch = await make("OWN-MATCH", "owner", "SCHEDULED", 1);
    const combined = "?q=match&status=SCHEDULED&paymentStatus=UNPAID&sort=oldest&limit=1";
    const matching = await (await read(combined)).json();
    assert.deepEqual(matching.meta, { page: 1, limit: 1, total: 1, totalPages: 1 });
    assert.deepEqual(matching.data.map(row => row._id), [String(ownMatch)]);
    assert.deepEqual((await (await read(combined + "&page=2")).json()).data, []);
    assert.deepEqual((await (await read(combined)).json()), matching);
    assert.equal((await (await read("/"+own)).json()).operatorName,"operator");
    assert.equal((await read("/"+collected+"/cancel","PATCH")).status,409);
    // Same date, status and search term across different owners and operators.
    const paidAt = new Date("2026-01-01");
    const ids = [];
    for (const [suffix, customerId, operatorId, verified] of [
      ["A", "owner", "operator", true], ["B", "owner", "operator", true],
      ["C", "foreign", "another-operator", true], ["D", "foreign", "operator", false],
    ]) {
      const requestNumber = "SORT-" + suffix;
      const transaction = "pi_" + suffix;
      const { insertedId: requestId } = await collections.collectionRequests.insertOne({
        requestNumber, customerId, operatorId, status: "PAID", paymentStatus: "PAID",
        verifiedTransactionId: transaction, paidAt, createdAt: paidAt,
        items: [{ categoryName: "Glass", processingStatus: "PENDING" }],
      });
      ids.push(String(requestId));
      if (verified) await collections.payments.insertOne({
        customerId, requestId, requestNumber, transactionId: "attempt_" + suffix,
        gatewayTransactionId: transaction, gatewayOutcome: "VERIFIED", status: "PAID",
        currency: "bdt", amountMinor: 100, createdAt: paidAt,
      });
    }
    const staffToken = await new SignJWT({}).setProtectedHeader({ kid: "test", alg: "EdDSA" })
      .setSubject("operator").setIssuer(issuer).setAudience("tracking").setExpirationTime("5m").sign(pair.privateKey);
    const endpoint = "http://127.0.0.1:" + server.address().port;
    const listAs = async (path, jwt) => {
      const response = await fetch(endpoint + path, { headers: { Authorization: "Bearer " + jwt } });
      assert.equal(response.status, 200);
      return response.json();
    };
    const work = await listAs("/api/operator/recycling?q=SORT&status=PENDING&sort=oldest&limit=1&page=2", staffToken);
    assert.deepEqual(work.meta, { page: 2, limit: 1, total: 2, totalPages: 2 });
    assert.deepEqual(work.data.map(row => row._id), [ids[1]]);
    const staff = await listAs("/api/operator/requests?q=SORT&status=PAID&paymentStatus=PAID&limit=1", staffToken);
    assert.equal(staff.meta.total, 3);
    const payments = await listAs("/api/payments/my?q=SORT&status=PAID&sort=oldest&limit=1&page=2", token);
    assert.deepEqual(payments.meta, { page: 2, limit: 1, total: 2, totalPages: 2 });
    assert.equal(payments.data[0].requestNumber, "SORT-B");
    const twice = await Promise.all([read("/"+own+"/cancel","PATCH"),read("/"+own+"/cancel","PATCH")]);
    assert.deepEqual(twice.map(r=>r.status).sort(),[200,409]);
    const saved = await collections.collectionRequests.findOne({_id:own});
    assert.equal(saved.status,"CANCELLED");
    assert.equal(saved.statusHistory.length,1);
    assert.deepEqual((await collections.notifications.distinct("userId",{requestId:own})).sort(),["admin","operator"]);
    const race = await make("ECO-004","owner","SCHEDULED",4);
    const [cancel,collect] = await Promise.all([
      read("/"+race+"/cancel","PATCH"),
      collections.collectionRequests.updateOne({_id:new ObjectId(race),status:"SCHEDULED"},{$set:{status:"COLLECTED"}}),
    ]);
    assert.equal(cancel.status,collect.modifiedCount ? 409 : 200);
    assert.equal(await collections.notifications.countDocuments({requestId:race}),collect.modifiedCount ? 0 : 2);
  } finally {
    await new Promise(resolve => server.close(resolve));
    await db.dropDatabase(); await client.close();
  }
});
