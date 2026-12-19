import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "node:http";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { seedRequest } from "./support/memory.mjs";
import { app } from "../src/app.ts";
import { connectDatabase } from "../src/db.ts";

test("admin review filters requests and transfers access and notifications atomically", {skip: !process.env.ADMIN_REVIEW_TEST_MONGODB_URI}, async t => {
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

    await t.test("operators schedule and collect only their current assignments", async () => {
      const work = seedRequest({ _id: undefined, requestNumber:"OP-1", status:"APPROVED", operatorId:"previous" });
      const { insertedId } = await collections.collectionRequests.insertOne(work);
      const directory = "/operator/requests";
      const path = directory + "/" + insertedId;
      const review = "/admin/requests/" + insertedId;
      const day = new Date(Date.now()+2*86400000).toISOString().slice(0,10);
      const schedule = {confirmedDate: day, timeSlot:"Morning"};
      const items = work.items.map(item => ({categoryId:String(item.categoryId), actualWeight:2.75}));
      assert.equal((await call(directory,"customer-1")).status,403);
      assert.equal((await call(directory,"inactive")).status,403);
      assert.deepEqual((await (await call(directory,"previous")).json()).requests.map(r=>r._id),[String(insertedId)]);
      assert.equal((await call(path+"/schedule","previous",{...schedule,timeSlot:"Midnight"})).status,400);
      assert.equal((await call(path+"/schedule","previous",{...schedule,confirmedDate:new Date().toISOString().slice(0,10)})).status,400);
      assert.equal((await call(review,"admin",{action:"reassign",operatorId:"next"})).status,200);
      assert.equal((await call(path,"previous")).status,404);
      assert.equal((await call(path+"/schedule","previous",schedule)).status,404);
      assert.equal((await call(path+"/collect","previous",{items})).status,404);
      assert.equal((await (await call(directory,"previous")).json()).total,0);
      assert.equal((await call(path+"/schedule","next",schedule)).status,200);
      for (const invalid of [items.slice(1), [items[0],items[0]], [{...items[0],categoryId:String(insertedId)},items[1]],
        [{...items[0],actualWeight:0},items[1]], [{...items[0],actualWeight:"5"},items[1]]]) {
        assert.equal((await call(path+"/collect","next",{items:invalid})).status,400);
      }
      process.env.CLOUDINARY_CLOUD_NAME = "test-collection";
      const proofImage = "https://res.cloudinary.com/test-collection/image/upload/v1/proof.jpg";
      assert.equal((await call(path+"/collect","next",{items,proofImage:"https://example.test/image.jpg"})).status,400);
      const collect = () => call(path+"/collect","next",{items,proofImage,notes:"Weighed on site"});
      assert.deepEqual((await Promise.all([collect(),collect()])).map(r=>r.status).sort(),[200,409]);
      const saved = await (await call(path,"next")).json();
      assert.equal(saved.status,"COLLECTED");
      assert.equal(saved.collection.proofImage,proofImage);
      assert.equal(saved.collection.notes,"Weighed on site");
      assert.ok(Date.parse(saved.collection.collectedAt));
      assert.deepEqual(saved.items.map(i=>i.actualWeight),[2.75,2.75]);
      assert.equal(saved.statusHistory.filter(h=>h.action==="COLLECT").length,1);
      for (const title of ["Pickup scheduled","Materials collected"]) {
        assert.equal(await collections.notifications.countDocuments({requestId:insertedId,userId:"customer-1",title}),1);
      }

      const race = await collections.collectionRequests.insertOne({...work,_id:undefined,requestNumber:"OP-2",status:"SCHEDULED",operatorId:"next"});
      const [cancel,collection] = await Promise.all([
        call("/requests/my/"+race.insertedId+"/cancel","customer-1",{}),
        call(directory+"/"+race.insertedId+"/collect","next",{items}),
      ]);
      assert.deepEqual([cancel.status,collection.status].sort(),[200,409]);
      const outcome = await collections.collectionRequests.findOne({_id:race.insertedId});
      assert.equal(outcome.status, cancel.ok ? "CANCELLED" : "COLLECTED");
      assert.equal(outcome.statusHistory.length,work.statusHistory.length+1);
      assert.equal(Boolean(outcome.collection),collection.ok);
    });

    await t.test("sorting requires verified payment, exact grams and one save per assigned item", async () => {
      const work = seedRequest({_id:undefined, requestNumber:"SORT-1", status:"PAID", paymentStatus:"PAID", operatorId:"next", verifiedTransactionId:"pi_sort"});
      work.items[0].actualWeight=20;
      work.items[1].actualWeight=0.301;
      const {insertedId:id}=await collections.collectionRequests.insertOne(work);
      const queue="/operator/recycling";
      const path="/operator/requests/"+id;
      const save=(index,body,user="next")=>call(path+"/recycling/"+work.items[index].categoryId,user,body);
      const complete=()=>call(path+"/complete","next",{});
      const split={recyclableWeight:15,nonRecyclableWeight:5};
      assert.equal((await call(queue,"customer-1")).status,403);
      assert.equal((await (await call(queue,"next")).json()).requests.length,0);
      assert.equal((await save(0,split)).status,409);
      await collections.payments.insertOne({requestId:id,customerId:work.customerId,transactionId:"attempt_sort",gatewayTransactionId:"pi_sort",status:"PAID",gatewayOutcome:"VERIFIED"});
      await collections.collectionRequests.updateOne({_id:id},{$set:{paymentStatus:"UNPAID"}});
      assert.equal((await save(0,split)).status,409);
      assert.equal((await complete()).status,409);
      await collections.collectionRequests.updateOne({_id:id},{$set:{paymentStatus:"PAID"}});
      assert.equal((await (await call(queue,"next")).json()).requests[0]._id,String(id));
      assert.equal((await (await call(queue,"previous")).json()).requests.length,0);
      assert.equal((await save(0,split,"previous")).status,404);
      assert.equal((await save(0,{...split,nonRecyclableWeight:6})).status,400);
      assert.equal((await save(0,{recyclableWeight:15.0001,nonRecyclableWeight:4.9999})).status,400);
      assert.equal((await save(0,{recyclableWeight:-1,nonRecyclableWeight:21})).status,400);
      const {insertedId:center}=await collections.recyclingCenters.insertOne({name:"Sorting center",isActive:false});
      const input={...split,recyclingCenterId:String(center),notes:"Clean paper"};
      assert.equal((await save(0,input)).status,400);
      await collections.recyclingCenters.updateOne({_id:center},{$set:{isActive:true}});
      assert.deepEqual((await Promise.all([save(0,input),save(0,input)])).map(r=>r.status).sort(),[200,409]);
      assert.equal((await complete()).status,409);
      assert.equal((await save(1,{recyclableWeight:0.101,nonRecyclableWeight:0.2})).status,200);
      assert.deepEqual((await Promise.all([complete(),complete()])).map(r=>r.status).sort(),[200,409]);
      assert.equal((await (await call(queue,"next")).json()).requests.length,0);
      for (const [url,user] of [["/requests/my/","customer-1"],["/admin/requests/","admin"]]) {
        const saved=await (await call(url+id,user)).json();
        assert.equal(saved.status,"COMPLETED");assert.equal(saved.paymentStatus,"PAID");
        assert.equal(saved.items[0].recycling.recyclingCenterName,"Sorting center");
        assert.equal(saved.items[0].recycling.recyclableWeight,15);
        assert.equal(saved.items[1].recycling.nonRecyclableWeight,0.2);
        assert.equal(saved.statusHistory.filter(h=>h.action==="COMPLETE").length,1);
      }
      assert.equal(await collections.notifications.countDocuments({requestId:id,userId:work.customerId,title:"Request completed"}),1);
    });
  } finally {
    await Promise.all([server,keys].map(s=>new Promise(resolve=>s.close(resolve))));
    await db.dropDatabase();
    await client.close();
  }
});
