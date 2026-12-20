import test from "node:test";
import assert from "node:assert/strict";
import { activeChatCatalog, answerChat, parseChat, usageLimiter } from "../src/routes/chat.ts";

const catalog = [{ name: "Glass", examples: ["Jam jars"] }];
function classify(topics, matches = [], inspect = () => {}) {
  return async (_url, init) => {
    inspect(JSON.parse(JSON.parse(init.body).contents[0].parts[0].text));
    return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({ topics, matches }) }] } }] });
  };
}
test("follow-up includes the previous exchange as untrusted data", async () => {
  const chat = parseChat({ message: "Which category?", history: [{ role: "user", text: "A jam jar" }, { role: "assistant", text: "Empty the jar." }] });
  const reply = await answerChat(chat, catalog, "test", classify(["categories"], [0], data => assert.deepEqual(data.history, chat.history)));
  assert.match(reply, /Glass.*Jam jars/);
});
test("unlisted waste only receives current options; a missing catalog index fails closed", async () => {
  const chat = parseChat({ message: "Do you collect batteries?" });
  assert.doesNotMatch(await answerChat(chat, catalog, "test", classify(["categories"])), /batteries/i);
  await assert.rejects(answerChat(chat, catalog, "test", classify(["categories"], [1])), { status: 503 });
});
test("payment questions use verified workflow guidance", async () => {
  const reply = await answerChat(parseChat({ message: "Where can I pay?" }), [], "test", classify(["payment"]));
  assert.match(reply, /Awaiting Payment.*Pay Now.*Payment History/);
});
test("provider errors, missing key and arbitrary provider text are handled safely", async () => {
  const chat = parseChat({ message: "Hello" });
  for (const send of [async () => new Response("private diagnostic", { status: 429 }), classify(["made up answer"]), async () => { throw Error("network"); }]) {
    await assert.rejects(answerChat(chat, [], "test", send), { status: 503, code: "CHAT_UNAVAILABLE" });
  }
  await assert.rejects(answerChat(chat, [], undefined), { status: 503 });
});
test("bounds messages, history, roles and per-customer usage", () => {
  for (const input of [{ message: " " }, { message: "a".repeat(801) }, { message: "ok", role: "ADMIN" },
    { message: "ok", history: Array(8).fill({}) }, { message: "ok", history: [{ role: "system", text: "x" }, {}] }]) {
    assert.throws(() => parseChat(input));
  }
  const reserve = usageLimiter();
  for (let i = 0; i < 8; i++) reserve("customer", 0);
  assert.throws(() => reserve("customer", 0), { status: 429 });
  reserve("other", 0);
  reserve("customer", 60000);
});

test("grounding queries only public fields of active waste categories", async () => {
  const documents = [{ ...catalog[0], isActive: true }, { name: "Batteries", examples: [], isActive: false }];
  const categories = { find(filter, options) {
    assert.deepEqual(options.projection, { _id: 0, name: 1, examples: 1 });
    return { sort() { return this; }, limit() { return this; }, async toArray() {
      return documents.filter(row => row.isActive === filter.isActive).map(({ name, examples }) => ({ name, examples }));
    } };
  } };
  assert.deepEqual(await activeChatCatalog(categories), catalog);
});
