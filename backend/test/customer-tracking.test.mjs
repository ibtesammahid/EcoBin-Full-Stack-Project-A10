import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "node:http";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { ObjectId } from "mongodb";
import { app } from "../src/app.ts";
import { connectDatabase } from "../src/db.ts";

test("customer tracking scopes reads and cancels only before collection", {skip: !process.env.TRACKING_TEST_MONGODB_URI}, async () => {
  const pair = await generateKeyPair("EdDSA");
  const jwk = await exportJWK(pair.publicKey);
  const keys = createServer((_req,res) => res.writeHead(200,{"Content-Type":"application/json"}).end(JSON.stringify({keys:[{...jwk,kid:"test",alg:"EdDSA"}]})));
  keys.listen(0,"127.0.0.1"); await once(keys,"listening");
  const issuer = "http://127.0.0.1:"+keys.address().port;
  Object.assign(process.env,{MONGODB_URI:process.env.TRACKING_TEST_MONGODB_URI,NODE_ENV:"test",MONGODB_DB_DEV:"tracking_"+randomUUID(),BETTER_AUTH_URL:issuer,JWT_AUDIENCE:"tracking"});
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
    assert.equal((await (await read("/"+own)).json()).operatorName,"operator");
    assert.equal((await read("/"+collected+"/cancel","PATCH")).status,409);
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
    await Promise.all([server,keys].map(s=>new Promise(resolve=>s.close(resolve))));
    await db.dropDatabase(); await client.close();
  }
});
