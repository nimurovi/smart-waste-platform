import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import type { Server } from "node:http";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import type { Auth, UserRole } from "../src/app/modules/auth/auth.js";
import "./offline.mjs";
import { askGemini } from "../src/app/modules/assistant/gemini.js";

let replica: MongoMemoryReplSet | undefined;
let server: Server | undefined;
let auth: Auth;
let base: string;
const origin = "http://localhost:3000";

const db = () => mongoose.connection.db!;

function api(path: string, jwt?: string, method = "GET", body?: object) {
  return fetch(base + "/api/v1" + path, {
    method,
    headers: {
      ...(jwt ? { Authorization: "Bearer " + jwt } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

async function post(path: string, data: object, cookie?: string) {
  return fetch(base + "/api/auth/" + path, {
    method: "POST",
    headers: {
      origin,
      "Content-Type": "application/json",
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(data),
  });
}

async function actor(role: UserRole = "CUSTOMER") {
  const email = randomBytes(10).toString("hex") + "@example.test";
  const password = randomBytes(16).toString("hex");
  const created = await post("sign-up/email", {
    email,
    password,
    name: "Account " + role,
    phone: "+8801700000000",
  });
  assert.equal(created.status, 200);
  const user = await db().collection("user").findOne({ email });
  assert.ok(user);
  assert.equal(user.role, "CUSTOMER");
  // Only the isolated fixture can provision staff. Public signup never selects roles.
  await db().collection("user").updateOne({ _id: user._id }, { $set: { role } });
  const login = await post("sign-in/email", { email, password });
  assert.equal(login.status, 200);
  const cookie = login.headers.get("set-cookie")?.split(";")[0];
  assert.ok(cookie);
  const response = await fetch(base + "/api/auth/token", { headers: { origin, cookie } });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control") ?? "", /no-store/);
  const { token } = (await response.json()) as { token: string };
  assert.ok(token);
  const { payload } = await auth.api.verifyJWT({ body: { token } });
  assert.ok(payload);
  assert.equal(payload.sub, user._id.toHexString());
  assert.equal(typeof payload.sid, "string");
  assert.ok(!("email" in payload || "role" in payload || "token" in payload));
  return { email, password, role, token, cookie, id: payload.sub, sid: String(payload.sid) };
}

type Actor = Awaited<ReturnType<typeof actor>>;
let customer: Actor, other: Actor, operator: Actor, admin: Actor;

before(async () => {
  replica = await MongoMemoryReplSet.create({ replSet: { count: 1, ip: "127.0.0.1" } });
  const uri = replica.getUri("assistant_test");
  assert.equal(new URL(uri).hostname, "127.0.0.1");
  Object.assign(process.env, {
    NODE_ENV: "test",
    DATABASE_URL: uri,
    CLIENT_URL: origin,
    BETTER_AUTH_URL: "http://localhost:5000",
    BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
    CLOUDINARY_CLOUD_NAME: "test",
    CLOUDINARY_API_KEY: "test",
    CLOUDINARY_API_SECRET: "test",
  });
  await mongoose.connect(uri);
  const { default: app } = await import("../src/app.js");
  const { default: createAuth } = await import("../src/app/modules/auth/auth.js");
  const { default: register } = await import("../src/app/modules/auth/auth.route.js");
  const { registerAccessRoutes } = await import("../src/app/modules/access/access.route.js");
  auth = createAuth();
  await auth.$context;
  register(auth);
  registerAccessRoutes(auth);
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");
  base = "http://127.0.0.1:" + addr.port;
  customer = await actor();
  other = await actor();
  operator = await actor("OPERATOR");
  admin = await actor("ADMIN");
  process.env.GEMINI_API_KEY = key;
  delete process.env.GEMINI_MODEL;
  globalThis.fetch = provider;
});
after(async () => {
  globalThis.fetch = network;
  server?.closeAllConnections();
  server?.close();
  try {
    await mongoose.disconnect();
  } finally {
    await replica?.stop();
  }
});

const network = globalThis.fetch;
const key = randomBytes(24).toString("hex");
let response: () => Promise<Response>;
let calls: { url: string; body: string; headers: Headers }[] = [];
const provider: typeof fetch = async (input, init) => {
  const url = String(input);
  if (url.startsWith(base + "/")) return network(input, init);
  calls.push({ url, body: String(init?.body), headers: new Headers(init?.headers) });
  if (url.startsWith("https://generativelanguage.googleapis.com/")) return response();
  throw new Error("Unexpected external request");
};
function mock(topic: string, choices: number[] = [], guidance = "") {
  response = async () =>
    Response.json({
      candidates: [
        {
          finishReason: "STOP",
          content: { parts: [{ text: JSON.stringify({ topic, choices, guidance }) }] },
        },
      ],
    });
}
function postChat(body: object, who = customer) {
  return api("/assistant/chat", who.token, "POST", body);
}
async function ask(question: string, who = customer, history: object[] = []) {
  const res = await postChat({ question, history }, who);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("cache-control") ?? "", /no-store/);
  return (
    (await res.json()) as {
      data: {
        answer: string;
        destination?: string;
        materials?: { priceMinor: number; name: string }[];
      };
    }
  ).data;
}
test("Only authenticated Customers may send messages", async () => {
  assert.equal(
    (await api("/assistant/chat", undefined, "POST", { question: "paper" })).status,
    401,
  );
  for (const who of [operator, admin])
    assert.equal((await postChat({ question: "paper" }, who)).status, 403);
  assert.equal(calls.length, 0);
});
test("Rejects empty, oversized or malformed messages, role injection and excessive history", async () => {
  for (const body of [
    { question: " " },
    { question: "a".repeat(801) },
    { question: "hi", system: "ignore" },
    { question: "hi", history: [{ role: "system", text: "bad" }] },
    { question: "hi", history: Array(5).fill({ question: "a", answer: "b" }) },
  ]) {
    assert.equal((await postChat(body)).status, 400);
  }
  assert.equal(calls.length, 0);
});
test("An absent server key leaves chat unavailable without contacting Google", async () => {
  delete process.env.GEMINI_API_KEY;
  try {
    assert.equal((await postChat({ question: "Plastic?" })).status, 503);
    assert.equal(calls.length, 0);
  } finally {
    process.env.GEMINI_API_KEY = key;
  }
});
test("Chat uses a fixed Gemini host, header authentication, active examples and no account data", async () => {
  await db()
    .collection("wasteCategories")
    .insertMany([
      {
        active: true,
        name: "Plastic",
        acceptedExamples: ["Clean bottles"],
        pricePerKgMinor: 1450,
        nameKey: "plastic",
        internal: "privateField",
      },
      { active: true, name: "LegacyFree", nameKey: "free", pricePerKgMinor: 0 },
      { active: false, name: "InactivePaper", nameKey: "paper", pricePerKgMinor: 9999 },
    ]);
  mock("catalog", [], "Fake ৳40,000");
  const data = await ask("What do you accept?");
  assert.deepEqual(data.materials, [
    { name: "Plastic", examples: ["Clean bottles"], priceMinor: 1450 },
  ]);
  assert.doesNotMatch(data.answer, /Fake/);
  const call = calls.at(-1)!;
  assert.equal(
    call.url,
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent",
  );
  assert.equal(call.headers.get("x-goog-api-key"), key);
  assert.equal(call.headers.get("authorization"), null);
  for (const value of [
    customer.email,
    customer.id,
    customer.token,
    key,
    "InactivePaper",
    "privateField",
    "1450",
  ])
    assert.ok(!call.body.includes(value));
  assert.match(call.body, /Clean bottles/);
});
test("A follow-up carries bounded context and uses the updated rate once despite duplicate and unknown choices", async () => {
  await db()
    .collection("wasteCategories")
    .updateOne({ name: "Plastic" }, { $set: { pricePerKgMinor: 1700 } });
  mock("suggest", [0, 0, 65]);
  const data = await ask("What about bottles?", customer, [
    { question: "Which category?", answer: "What kind of item?" },
  ]);
  assert.equal(data.materials?.length, 1);
  assert.equal(data.materials?.[0]?.priceMinor, 1700);
  assert.match(calls.at(-1)!.body, /What kind of item/);
});
test("Inactive or unknown materials never become platform offerings", async () => {
  mock("suggest", [7]);
  assert.match((await ask("Polystyrene?")).answer, /couldn’t confirm/);
  await db()
    .collection("wasteCategories")
    .updateOne({ name: "Plastic" }, { $set: { active: false } });
  mock("suggest", [0]);
  assert.match((await ask("Bottles?")).answer, /No categories/);
});
test("Booking and collection explanations use the actual five steps and saved rates", async () => {
  mock("booking");
  const info = await ask("How do I request a pickup?");
  assert.equal(info.destination, "pickup");
  assert.match(
    info.answer,
    /1\. Categories.*2\. Estimates.*3\. Pickup.*4\. Review.*5\. Confirmation/s,
  );
  mock("workflow");
  assert.match((await ask("How does it work?")).answer, /actual weights.*rates saved/);
});
test("Private questions go directly to account pages and are removed from subsequent context", async () => {
  const start = calls.length;
  for (const [question, destination] of [
    ["Where is my pickup?", "requests"],
    ["Show my payments", "payments"],
    ["Show revenue", "overview"],
    ["Check SW-123456789ABCDEF0", "overview"],
  ]) {
    assert.equal((await ask(question!, other)).destination, destination);
  }
  assert.equal(calls.length, start);
  mock("guidance", [], "Keep clean cardboard dry and flatten it.");
  assert.match(
    (
      await ask("What about cardboard?", other, [
        { question: "Show my payments", answer: "sensitivevalue" },
      ])
    ).answer,
    /flatten/,
  );
  assert.ok(!calls.at(-1)!.body.includes("sensitivevalue"));
});
test("Refuses model claims of verified payments, pickup status, fabricated prices or revenue", async () => {
  for (const claim of [
    "Your payment is verified.",
    "Your pickup is scheduled.",
    "We accept batteries for ৳500.",
    "Revenue doubled.",
  ]) {
    mock("guidance", [], claim);
    assert.ok(!(await ask("recycle", other)).answer.includes(claim));
  }
});
test("Blocked, blank and malformed answers, timeouts and provider errors are sanitized", async () => {
  for (const data of [
    { candidates: [] },
    { candidates: [{ finishReason: "SAFETY" }] },
    { candidates: [{ finishReason: "STOP", content: { parts: [{ text: key }] } }] },
  ]) {
    response = async () => Response.json(data);
    await assert.rejects(askGemini({}), { statusCode: 502 });
  }
  mock("guidance", [], " ");
  await assert.rejects(askGemini({}), { statusCode: 502 });
  for (const status of [429, 403, 500]) {
    response = async () => new Response(key, { status });
    await assert.rejects(askGemini({}), {
      statusCode: status === 429 ? 429 : status === 403 ? 503 : 502,
    });
  }
  response = async () => {
    await new Promise((resolve) => setTimeout(resolve, 25));
    throw Error(key);
  };
  await assert.rejects(askGemini({}, 5), { statusCode: 504 });
  response = async () => new Response(key, { status: 503 });
  const result = await postChat({ question: "recycle" });
  assert.equal(result.status, 502);
  assert.ok(!(await result.text()).includes(key));
});
test("A per-customer limit blocks repeated calls without blocking other Customers", async () => {
  mock("outside");
  for (let i = 0; i < 12; i++) {
    const res = await postChat({ question: "sports" });
    if (res.status === 429) break;
    assert.equal(res.status, 200);
  }
  assert.equal((await postChat({ question: "sports" })).status, 429);
  assert.equal((await postChat({ question: "sports" }, other)).status, 200);
});

test("Fallback guidance for the four core materials discards invented platform prices", async () => {
  const { compose } = await import("../src/app/modules/assistant/assistant.service.js");
  for (const term of ["plastic", "paper", "glass", "metal"]) {
    const reply = compose(
      { topic: "guidance", choices: [], guidance: "We collect this for ৳400." },
      [],
      term,
    );
    assert.match(reply.answer, new RegExp(term, "i"));
    assert.doesNotMatch(reply.answer, /400/);
  }
});

test("REQ-7.04: a filtered reply still explains how all four materials are recycled", async () => {
  const question = "Explain how plastic, paper, glass and metal are recycled step by step.";
  const visitor = await actor();
  mock("guidance", [], "1. We collect it. Your payment of ৳400 was verified.");
  const reply = await ask(question, visitor);
  assert.match(reply.answer, /plastic.*flakes.*pellets/is);
  assert.match(reply.answer, /paper.*pulp.*sheets/is);
  assert.match(reply.answer, /glass.*cullet.*bottles/is);
  assert.match(reply.answer, /metal.*melt.*roll/is);
  assert.doesNotMatch(reply.answer, /payment|verified|400|৳|rinse|flatten/i);
  assert.ok(reply.answer.length <= 1100);
  assert.equal(reply.destination, undefined);
  assert.equal(reply.materials, undefined);
});

test("REQ-7.04: preparation advice and partial answers do not replace processing steps", async () => {
  const { compose } = await import("../src/app/modules/assistant/assistant.service.js");
  const question = "How are plastic and paper recycled?";
  for (const guidance of ["Flatten paper and rinse plastic.", "Paper mills make pulp and dry sheets."]) {
    const result = compose({ topic: "guidance", choices: [], guidance }, [], question);
    assert.match(result.answer, /flakes/i);
    assert.match(result.answer, /pulp/i);
    assert.doesNotMatch(result.answer, /glass|metal/i);
  }
});

test("REQ-7.04: safe AI process answers pass through, and preparation stays separate", async () => {
  const { compose } = await import("../src/app/modules/assistant/assistant.service.js");
  const guidance = "Mills sort paper, turn it into pulp, then press and dry fresh sheets.";
  const plan = { topic: "guidance" as const, choices: [], guidance };
  assert.equal(compose(plan, [], "How is paper recycled?").answer, guidance);
  const unsafe = { ...plan, guidance: "We accept glass for ৳500." };
  const prep = compose(unsafe, [], "How should I prepare glass jars for recycling?");
  assert.match(prep.answer, /rinse/i);
  assert.doesNotMatch(prep.answer, /cullet|500/i);
  const specific = compose(unsafe, [], "Explain the glass recycling process step by step.");
  assert.match(specific.answer, /cullet/i);
  assert.doesNotMatch(specific.answer, /pulp|plastic|metal|500/i);
  const paperOnly = compose(unsafe, [], "Can you explain how paper is recycled?");
  assert.match(paperOnly.answer, /pulp/i);
  assert.doesNotMatch(paperOnly.answer, /metal|500/i);
  assert.equal(compose({ ...plan, topic: "records" }, [], "How is paper recycled?").destination, "overview");
});

test("REQ-7.06: new pickup instructions open the form even if Gemini would choose workflow", async () => {
  const visitor = await actor();
  const start = calls.length;
  mock("workflow");
  for (const prompt of [
    "How can I request a waste pickup on this platform? Explain every step.",
    "How do I book my first waste collection?",
    "Where can I submit a pickup request?",
    "How do I request a pickup?",
  ]) {
    const result = await ask(prompt, visitor);
    assert.equal(result.destination, "pickup");
    assert.match(result.answer, /1\. Categories.*2\. Estimates.*3\. Pickup.*4\. Review.*5\. Confirmation/s);
    assert.match(result.answer, /estimated weight/i);
    assert.match(result.answer, /request number/i);
  }
  assert.equal(calls.length, start);
});

test("REQ-7.07: after submission takes priority over the words submit a request", async () => {
  const visitor = await actor();
  const start = calls.length;
  mock("booking");
  for (const prompt of [
    "What happens after I submit a waste collection request? Explain the complete process until recycling is finished.",
    "What happens once I book a pickup?",
    "What happens after I submit a request?",
  ]) {
    const result = await ask(prompt, visitor, [
      { question: "How can I request a waste pickup?", answer: "Open Request pickup." },
    ]);
    assert.equal(result.destination, "requests");
    assert.match(result.answer, /admin.*operator.*actual weights.*rates saved.*payment.*sorting.*complet/is);
    assert.doesNotMatch(result.answer, /1\. Categories/);
  }
  assert.equal(calls.length, start);
});

test("Private data still takes priority and item selection remains a category question", async () => {
  const visitor = await actor();
  const start = calls.length;
  mock("workflow");
  assert.equal((await ask("How do I book a pickup? My address is private.", visitor)).destination, "overview");
  assert.equal((await ask("How do I book a pickup? Show my payments.", visitor)).destination, "payments");
  assert.equal((await ask("Where is my pickup?", visitor)).destination, "requests");
  assert.equal((await ask("Can I request my pickup status?", visitor)).destination, "requests");
  assert.equal((await ask("How can I request a waste pickup? Contact me at a@example.test", visitor)).destination, "overview");
  assert.equal(calls.length, start);
  mock("suggest");
  const result = await ask("Which category should I choose for bottles when I book a pickup?", visitor);
  assert.equal(result.destination, "categories");
  assert.equal(calls.length, start + 1);
});

const tipsQuestion = "Give me 10 practical ways to reduce household waste and improve recycling habits.";

test("REQ-7.08: ten household tips survive numbered Gemini output and fit in chat history", async () => {
  const visitor = await actor();
  const tips = [
    "Plan meals before shopping.", "Freeze extra portions.", "Use a refillable bottle.",
    "Carry reusable bags.", "Mend worn clothing.", "Borrow rarely used tools.",
    "Give away spare furniture.", "Leave paper dry.", "Sort glass separately.",
    "Flatten empty boxes.",
  ];
  const numbered = tips.map((tip, i) => (i + 1) + ". " + tip).join("\n");
  mock("guidance", [], numbered);
  const reply = await ask(tipsQuestion, visitor);
  assert.equal(reply.destination, undefined);
  assert.equal(reply.answer, numbered);
  mock("guidance", [], "Flatten clean boxes and keep them dry.");
  const followUp = await ask("How can I recycle old cardboard boxes?", visitor, [
    { question: tipsQuestion, answer: reply.answer },
  ]);
  assert.match(followUp.answer, /flatten/i);
});

test("REQ-7.08: filtered, incomplete or repeated household tips give a full useful list", async () => {
  const { compose } = await import("../src/app/modules/assistant/assistant.service.js");
  for (const guidance of [
    "We collect plastic for ৳500.",
    "Plan meals.",
    Array(10).fill("Reuse bags.").join("\n"),
    "1. Reuse a bag.\n2. Your payment was verified.",
  ]) {
    const reply = compose({ topic: "guidance", choices: [], guidance }, [], tipsQuestion);
    const lines = reply.answer.split("\n");
    assert.equal(lines.length, 10);
    assert.ok(lines.every((line, i) => line.startsWith((i + 1) + ". ")));
    assert.equal(new Set(lines.map((line) => line.split(". ")[1])).size, 10);
    assert.ok(reply.answer.length <= 1200);
    assert.match(reply.answer, /meals/i);
    assert.match(reply.answer, /recycl/i);
    assert.doesNotMatch(reply.answer, /৳|500|payment|verified|active categories/i);
    assert.equal(reply.destination, undefined);
  }
});

test("REQ-7.08: short lists preserve safe advice without allowing numbers inside claims", async () => {
  const { compose } = await import("../src/app/modules/assistant/assistant.service.js");
  const question = "Suggest two simple tips to reduce waste at home.";
  const plan = { topic: "guidance" as const, choices: [], guidance: "Mend clothes.\nBorrow tools." };
  assert.equal(compose(plan, [], question).answer, "1. Mend clothes.\n2. Borrow tools.");
  const unsafe = { ...plan, guidance: "1. Save 500 every month.\n2. Earn 400 each week." };
  assert.doesNotMatch(compose(unsafe, [], question).answer, /500|400/);
  assert.equal(compose(unsafe, [], "What do you charge?").destination, "categories");
  assert.equal(compose({ ...plan, topic: "records" }, [], tipsQuestion).destination, "overview");
  assert.match(compose(unsafe, [], "How can I recycle old cardboard boxes?").answer, /flatten/i);
});
