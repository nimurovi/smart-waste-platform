import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import type { Server } from "node:http";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import type { Auth, UserRole } from "../src/app/modules/auth/auth.js";
import { validCheckout } from "../src/app/modules/payments/sslcommerz.js";

let replica: MongoMemoryReplSet | undefined;
let server: Server | undefined;
let auth: Auth;
let base: string;
const origin = "http://localhost:3000";
const oid = (id: string) => new mongoose.Types.ObjectId(id);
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
  const uri = replica.getUri("payment_test");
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
  Object.assign(process.env, settings);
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

const settings = {
  SSLCOMMERZ_SANDBOX_STORE_ID: "test-store",
  SSLCOMMERZ_SANDBOX_STORE_PASSWORD: randomBytes(14).toString("hex"),
  SSLCOMMERZ_CALLBACK_ORIGIN: "https://callback.example.test",
};
const network = globalThis.fetch;
const sessions = new Map<string, URLSearchParams>();
let initMode = "ok",
  queryChange: Record<string, unknown> = {},
  validationChange: Record<string, unknown> = {},
  validations = 0,
  transactionStatus = "FAILED",
  transactionQueries = 0;
const provider: typeof fetch = async (input, init) => {
  const url = new URL(String(input));
  if (url.origin === base) return network(input, init);
  assert.equal(url.origin, "https://sandbox.sslcommerz.com");
  assert.equal(init?.redirect, "error");
  const params = init?.body instanceof URLSearchParams ? init.body : url.searchParams;
  assert.equal(params.get("store_passwd"), settings.SSLCOMMERZ_SANDBOX_STORE_PASSWORD);
  assert.equal(params.get("store_id"), settings.SSLCOMMERZ_SANDBOX_STORE_ID);
  if (url.pathname === "/gwprocess/v4/api.php") {
    assert.equal(init?.method, "POST");
    const id = params.get("tran_id")!;
    assert.ok(!sessions.has(id));
    sessions.set(id, params);
    if (initMode === "timeout") throw Error("simulated timeout");
    const target =
      initMode === "wrong" ? "https://wrong.example.test" : "https://sandbox.sslcommerz.com";
    return Response.json({
      status: "SUCCESS",
      sessionkey: "s" + id,
      GatewayPageURL:
        target +
        (initMode === "alternate" ? "/checkout/test" : "/gwprocess/v4/gw.php") +
        "?SESSIONKEY=s" +
        id,
    });
  }
  const validation = url.pathname === "/validator/api/validationserverAPI.php";
  if (!validation) assert.equal(url.pathname, "/validator/api/merchantTransIDvalidationAPI.php");
  if (!validation && params.has("tran_id")) {
    assert.equal(params.has("sessionkey"), false);
    const attemptId = params.get("tran_id")!;
    const original = sessions.get(attemptId);
    assert.ok(original);
    transactionQueries++;
    return Response.json({
      APIConnect: "DONE",
      no_of_trans_found: 1,
      element: [
        {
          status: transactionStatus,
          tran_id: attemptId,
          amount: original.get("total_amount"),
          currency: "BDT",
        },
      ],
    });
  }
  const id = params.get(validation ? "val_id" : "sessionkey")!.slice(1);
  assert.ok(sessions.has(id));
  const amount = sessions.get(id)!.get("total_amount");
  if (validation) validations++;
  return Response.json({
    APIConnect: "DONE",
    status: validation ? "VALIDATED" : "VALID",
    sessionkey: "s" + id,
    tran_id: id,
    val_id: "v" + id,
    bank_tran_id: "b" + id,
    amount,
    currency: "BDT",
    currency_type: "BDT",
    currency_amount: amount,
    risk_level: "0",
    card_type: "VISA-Test",
    card_no: "private-data",
    ...(validation ? validationChange : queryChange),
  });
};
const pickups = () => db().collection("collectionRequests");
const payments = () => db().collection("payments");
async function fixture(changes: object = {}) {
  const _id = new mongoose.Types.ObjectId(),
    now = new Date();
  await pickups().insertOne({
    _id,
    requestNumber: "SW-" + _id,
    customerId: customer.id,
    customerSnapshot: { name: "Dana Test", email: customer.email, phone: "01234567890" },
    pickup: { address: "Lake Road", cityOrDistrict: "Dhaka" },
    currency: "BDT",
    collectedAt: now,
    feeConfirmedAt: now,
    estimatedFeeMinor: 8000,
    finalFeeMinor: 9505,
    paymentStatus: "UNPAID",
    requestStatus: "AWAITING_PAYMENT",
    createdAt: now,
    history: [],
    ...changes,
  });
  return _id.toHexString();
}
const pickup = (id: string) => pickups().findOne({ _id: oid(id) });
const checkout = (id: string, body: object = { postcode: "1230" }, token = customer.token) =>
  api("/payments/checkout/" + id, token, "POST", body);
const read = (id: string, token = customer.token) => api("/payments/" + id, token);
const check = (id: string, token = customer.token) =>
  api("/payments/" + id + "/check", token, "POST", {});
const ipn = (id: string) =>
  fetch(base + "/api/v1/payments/ipn", {
    method: "POST",
    body: new URLSearchParams({
      tran_id: id,
      status: "VALID",
      val_id: "untrusted",
      amount: "0.01",
    }),
  });
const back = (id: string, outcome = "success") =>
  fetch(base + "/api/v1/payments/return/" + id + "/" + outcome, {
    method: "POST",
    redirect: "manual",
    body: new URLSearchParams({ tran_id: id, status: "VALID" }),
  });
async function ok(response: Promise<Response>) {
  const r = await response;
  const json = await r.json();
  assert.equal(r.status, 200, JSON.stringify(json));
  return json.data;
}
async function open() {
  const id = await fixture();
  const { attemptId } = await ok(checkout(id));
  return { id, a: String(attemptId) };
}
test("Only the owning Customer can create, see, resume or refresh a checkout", async () => {
  const { id, a } = await open();
  for (const [token, code] of [
    ["", 401],
    [operator.token, 403],
    [admin.token, 403],
    [other.token, 404],
  ] as const) {
    assert.equal((await checkout(id, { postcode: "1230" }, token)).status, code);
    assert.equal((await read(a, token)).status, code);
    assert.equal((await check(a, token)).status, code);
    assert.equal((await api("/payments/" + a + "/resume", token, "POST", {})).status, code);
  }
  assert.deepEqual(await ok(api("/payments", other.token)), []);
  assert.equal((await api("/payments?customerId=" + customer.id, other.token)).status, 400);
});
test("Only a confirmed unpaid pickup in range can enter the gateway", async () => {
  const count = sessions.size;
  for (const invalid of [
    { requestStatus: "COLLECTED" },
    { feeConfirmedAt: null },
    { collectedAt: null },
    { paymentStatus: "PAID" },
    { paidAt: new Date() },
    { currency: "USD" },
    { finalFeeMinor: null },
    { finalFeeMinor: 2.5 },
    { paymentStatus: "UNKNOWN" },
  ])
    assert.equal((await checkout(await fixture(invalid))).status, 409);
  for (const amount of [0, 999, 50000001])
    assert.equal((await checkout(await fixture({ finalFeeMinor: amount }))).status, 422);
  assert.equal(sessions.size, count);
  for (const amount of [1000, 50000000])
    await ok(checkout(await fixture({ finalFeeMinor: amount })));
});
test("Reject extra fields and invalid billing details before reserving a checkout", async () => {
  const id = await fixture();
  for (const invalid of [
    {},
    { postcode: "x" },
    { postcode: "1230", total_amount: 1 },
    { postcode: "1230", customerId: other.id },
    { postcode: "1230", currency: "USD" },
    { postcode: "1230", paymentStatus: "PAID" },
  ])
    assert.equal((await checkout(id, invalid)).status, 400);
  assert.equal((await pickup(id))?.paymentStatus, "UNPAID");
});
test("Checkout fails closed with missing credentials, insecure callback or production server", async () => {
  const id = await fixture();
  for (const [name, value] of [
    ["SSLCOMMERZ_SANDBOX_STORE_ID", ""],
    ["SSLCOMMERZ_SANDBOX_STORE_PASSWORD", ""],
    ["SSLCOMMERZ_CALLBACK_ORIGIN", "http://example.test"],
    ["NODE_ENV", "production"],
  ] as const) {
    const old = process.env[name];
    try {
      process.env[name] = value;
      assert.equal((await checkout(id)).status, 503);
    } finally {
      process.env[name] = old;
    }
  }
  assert.equal(await payments().countDocuments({ requestId: oid(id) }), 0);
});
test("The server uses BDT, the exact confirmed fee, trusted callback origins and no secret in history", async () => {
  const { id, a } = await open();
  const params = sessions.get(a)!;
  assert.equal(params.get("currency"), "BDT");
  assert.equal(params.get("total_amount"), "95.05");
  assert.equal(params.get("cus_postcode"), "1230");
  for (const key of ["success_url", "fail_url", "cancel_url", "ipn_url"])
    assert.equal(new URL(params.get(key)!).origin, settings.SSLCOMMERZ_CALLBACK_ORIGIN);
  assert.equal((await pickup(id))?.paymentStatus, "PENDING");
  const json = JSON.stringify(await ok(read(a)));
  assert.ok(!json.includes(settings.SSLCOMMERZ_SANDBOX_STORE_PASSWORD));
  assert.doesNotMatch(json, /hostedUrl|sessionKey|validationId|customerId|card_no/);
});
test("Two simultaneous checkouts reserve one reference and reuse the hosted link", async () => {
  const id = await fixture(),
    prior = sessions.size;
  queryChange = { status: "UNATTEMPTED" };
  try {
    const [first, second] = await Promise.all([ok(checkout(id)), ok(checkout(id))]);
    assert.equal(first.attemptId, second.attemptId);
    const again = await ok(checkout(id));
    assert.equal(again.url, first.url || second.url);
    assert.ok(again.url.startsWith("https://sandbox.sslcommerz.com/gwprocess/"));
    assert.equal(sessions.size, prior + 1);
    assert.equal(await payments().countDocuments({ requestId: oid(id) }), 1);
  } finally {
    queryChange = {};
  }
});
test("A provider-selected sandbox path works for both new and resumed checkout", async () => {
  const id = await fixture();
  const before = sessions.size;
  initMode = "alternate";
  queryChange = { status: "UNATTEMPTED" };
  try {
    const first = await ok(checkout(id));
    const expected = "https://sandbox.sslcommerz.com/checkout/test?SESSIONKEY=s" + first.attemptId;
    assert.equal(first.url, expected);
    const resumed = await ok(
      api("/payments/" + first.attemptId + "/resume", customer.token, "POST", {}),
    );
    assert.equal(resumed.url, expected);
    assert.equal(sessions.size, before + 1);
    assert.equal((await pickup(id))?.paymentStatus, "PENDING");
  } finally {
    initMode = "ok";
    queryChange = {};
  }
});
test("Checkout permits only HTTPS sandbox URLs without embedded credentials", () => {
  for (const url of [
    "http://sandbox.sslcommerz.com/checkout",
    "https://sandbox.sslcommerz.com:444/checkout",
    "https://sandbox.sslcommerz.com.example.test/checkout",
    "https://sandbox.sslcommerz.com@example.test/checkout",
    "https://user:pass@sandbox.sslcommerz.com/checkout",
    "https://securepay.sslcommerz.com/checkout",
    "blob:https://sandbox.sslcommerz.com/checkout",
    "//sandbox.sslcommerz.com/checkout",
    "/checkout",
    "javascript:alert(1)",
  ])
    assert.equal(validCheckout(url), false, url);
});
test("Opening timeout or unsafe checkout URL never grants payment and permits a fresh attempt", async () => {
  for (const mode of ["timeout", "wrong"]) {
    const id = await fixture();
    initMode = mode;
    try {
      assert.equal((await checkout(id)).status, 502);
    } finally {
      initMode = "ok";
    }
    assert.equal((await pickup(id))?.paymentStatus, "FAILED");
    assert.equal((await pickup(id))?.requestStatus, "AWAITING_PAYMENT");
    await ok(checkout(id));
    assert.equal(await payments().countDocuments({ requestId: oid(id) }), 2);
  }
});
test("A browser success path, forged notification and an unverified result cannot mark a request paid", async () => {
  const { id, a } = await open();
  queryChange = { status: "PENDING" };
  try {
    assert.equal((await api("/payments/return/" + a + "/success")).status !== 200, true);
    const redirect = await back(a);
    assert.equal(redirect.status, 303);
    assert.equal(redirect.headers.get("location"), origin + "/dashboard/payments/" + a);
    assert.equal((await ipn(a)).status, 503);
    assert.equal((await ok(check(a))).status, "PENDING");
    assert.equal((await pickup(id))?.paymentStatus, "PENDING");
    assert.equal((await ipn("invalid")).status, 400);
    assert.equal((await ipn("SW" + "a".repeat(26))).status, 404);
  } finally {
    queryChange = {};
  }
});
test("Untrusted results, store mismatch, foreign currency, high risk and incorrect values stay pending", async () => {
  const { id, a } = await open();
  try {
    for (const changes of [
      { amount: "95.051" },
      { amount: "0.01" },
      { currency: "USD" },
      { currency_type: "EUR" },
      { currency_amount: "0" },
      { store_id: "different" },
      { tran_id: "wrong" },
      { val_id: "wrong" },
      { bank_tran_id: "wrong" },
      { risk_level: "1" },
      { risk_level: null },
      { status: "INVALID" },
      { status: "FAILED" },
    ]) {
      validationChange = changes;
      assert.equal((await check(a)).status, 502);
    }
    validationChange = {};
    for (const changes of [
      { APIConnect: "FAILED" },
      { status: "UNKNOWN" },
      { tran_id: "x" },
      { amount: "9.50" },
      { risk_level: 1 },
      { sessionkey: "bad" },
    ]) {
      queryChange = changes;
      assert.equal((await check(a)).status, 502);
    }
    assert.equal((await pickup(id))?.paymentStatus, "PENDING");
    assert.equal((await ok(read(a))).status, "PENDING");
  } finally {
    queryChange = {};
    validationChange = {};
  }
});
for (const state of ["FAILED", "EXPIRED", "CANCELLED"]) {
  test("Verified " + state + " closes only the attempt and permits one new checkout", async () => {
    const { id, a } = await open();
    queryChange = { status: state };
    try {
      assert.equal((await ipn(a)).status, 200);
    } finally {
      queryChange = {};
    }
    const row = await pickup(id);
    assert.equal(row?.requestStatus, "AWAITING_PAYMENT");
    assert.equal(row?.paymentStatus, state === "CANCELLED" ? "UNPAID" : "FAILED");
    const retry = await ok(checkout(id));
    assert.notEqual(retry.attemptId, a);
    await ok(check(retry.attemptId));
    await back(a, "fail");
    assert.equal((await pickup(id))?.paymentStatus, "PAID");
    assert.equal(await payments().countDocuments({ requestId: oid(id), status: "PAID" }), 1);
  });
}
test("A FAILED session with CANCELLED transaction closes unpaid once and permits retry", async () => {
  const { id, a } = await open();
  const prior = transactionQueries;
  queryChange = { status: "FAILED" };
  transactionStatus = "CANCELLED";
  try {
    const results = await Promise.all([back(a, "cancel"), ipn(a), check(a)]);
    assert.deepEqual(results.map((r) => r.status), [303, 200, 200]);
    assert.equal((await ipn(a)).status, 200);
    assert.equal(transactionQueries, prior + 1);
    const entry = await ok(read(a));
    assert.equal(entry.status, "UNPAID");
    assert.equal(entry.reason, "cancelled");
    assert.ok(!entry.paidAt && !entry.transactionId);
    const row = await pickup(id);
    assert.equal(row?.requestStatus, "AWAITING_PAYMENT");
    assert.equal(row?.paymentStatus, "UNPAID");
    assert.equal(row?.history.length, 1);
    assert.equal(row?.history[0].event, "Checkout cancelled");
    assert.equal(await db().collection("notifications").countDocuments({ requestId: oid(id) }), 0);
  } finally {
    queryChange = {};
    transactionStatus = "FAILED";
  }
  const retry = await ok(checkout(id));
  assert.notEqual(retry.attemptId, a);
  await back(a, "success");
  assert.equal((await pickup(id))?.paymentAttemptId, retry.attemptId);
  assert.equal((await ok(check(retry.attemptId))).status, "PAID");
  assert.equal(await payments().countDocuments({ requestId: oid(id), status: "PAID" }), 1);
});

test("A cancel return cannot override a verified failure", async () => {
  const { id, a } = await open();
  const prior = transactionQueries;
  queryChange = { status: "FAILED" };
  try {
    assert.equal((await back(a, "cancel")).status, 303);
    const entry = await ok(read(a));
    assert.equal(entry.status, "FAILED");
    assert.equal(entry.reason, "failed");
    assert.equal((await pickup(id))?.history[0].event, "Checkout failed");
    assert.equal(transactionQueries, prior + 1);
  } finally {
    queryChange = {};
  }
});

test("Conflicting lookups preserve the pending session for a later confirmed cancellation", async () => {
  const { id, a } = await open();
  const before = validations;
  queryChange = { status: "FAILED" };
  transactionStatus = "VALID";
  try {
    assert.equal((await check(a)).status, 502);
    assert.equal(validations, before);
    const row = await pickup(id);
    assert.equal(row?.paymentStatus, "PENDING");
    assert.equal(row?.history.length, 0);
    const record = await payments().findOne({ attemptId: a });
    assert.ok(record?.sessionKey && record.hostedUrl);
    assert.ok(!record.closedAt && !record.paidAt);
    assert.equal(await db().collection("notifications").countDocuments({ requestId: oid(id) }), 0);
    transactionStatus = "CANCELLED";
    assert.equal((await ok(check(a))).reason, "cancelled");
    assert.equal((await pickup(id))?.history.length, 1);
  } finally {
    queryChange = {};
    transactionStatus = "FAILED";
  }
});

test("Concurrent IPN, browser return and status checks settle once and notify only the owner", async () => {
  const { id, a } = await open();
  const results = await Promise.all([ipn(a), back(a), check(a), ipn(a)]);
  assert.deepEqual(
    results.map((r) => r.status),
    [200, 303, 200, 200],
  );
  const row = await pickup(id);
  assert.equal(row?.paymentStatus, "PAID");
  assert.equal(row?.requestStatus, "PAID");
  assert.equal(row?.history.length, 1);
  const notices = await db()
    .collection("notifications")
    .find({ requestId: oid(id) })
    .toArray();
  assert.equal(notices.length, 1);
  assert.equal(notices[0]?.userId, customer.id);
  const tx = await ok(read(a));
  assert.equal(tx.transactionId, "b" + a);
  assert.equal(tx.method, "VISA-Test");
  assert.ok(tx.paidAt);
  const prior = validations;
  await back(a, "cancel");
  await ipn(a);
  assert.equal(validations, prior);
  assert.equal((await checkout(id)).status, 409);
  const saved = await payments().findOne({ attemptId: a });
  assert.doesNotMatch(JSON.stringify(saved), /private-data|hostedUrl|sessionKey|store_passwd/);
});
test("A stale amount rolls back both writes and keeps an unverified attempt pending", async () => {
  const { id, a } = await open();
  await pickups().updateOne({ _id: oid(id) }, { $set: { finalFeeMinor: 1234 } });
  assert.equal((await check(a)).status, 409);
  assert.equal((await ok(read(a))).status, "PENDING");
  assert.equal((await pickup(id))?.paymentStatus, "PENDING");
});
test("The same bank transaction cannot settle a second pickup", async () => {
  const first = await open();
  await ok(check(first.a));
  const second = await open();
  queryChange = validationChange = { bank_tran_id: "b" + first.a };
  try {
    const res = await check(second.a);
    assert.ok(!res.ok);
    assert.equal((await pickup(second.id))?.paymentStatus, "PENDING");
    assert.equal((await ok(read(second.a))).status, "PENDING");
  } finally {
    queryChange = {};
    validationChange = {};
  }
});
test("An interrupted initialization can be retried without discarding a live session", async () => {
  const { id, a } = await open();
  await payments().updateOne(
    { attemptId: a },
    { $set: { openingUntil: new Date(0) }, $unset: { hostedUrl: 1, sessionKey: 1 } },
  );
  assert.equal((await ok(check(a))).status, "FAILED");
  assert.equal((await pickup(id))?.paymentStatus, "FAILED");
  assert.notEqual((await ok(checkout(id))).attemptId, a);
});
test("History pagination, private transaction details and verified dashboard totals remain scoped", async () => {
  const list = await api("/payments?page=1", customer.token);
  const { data, meta } = await list.json();
  assert.equal(data.length, 10);
  assert.ok(meta.total > 10);
  assert.equal((await read(data[0].attemptId, other.token)).status, 404);
  assert.equal((await api("/payments?page=0", customer.token)).status, 400);
  const total = await payments().countDocuments({ customerId: customer.id, status: "PAID" });
  assert.equal(
    (await ok(api("/dashboards/customer", customer.token))).totalPaidMinor,
    total * 9505,
  );
  assert.equal((await ok(api("/dashboards/customer", other.token))).totalPaidMinor, 0);
});

// Recycling uses a payment settled through the simulated SSLCommerz endpoints above.
const recycle = "/operator/recycling";
const paper = new mongoose.Types.ObjectId();
const glass = new mongoose.Types.ObjectId();
async function sortingFixture(paid = true, second = 2000) {
  const id = await fixture({
    operatorId: operator.id,
    decisionVersion: 0,
    items: [
      { categoryId: paper, categoryName: "Paper", actualGrams: 3001, processingStatus: "PENDING" },
      {
        categoryId: glass,
        categoryName: "Glass",
        actualGrams: second,
        processingStatus: "PENDING",
      },
    ],
  });
  if (paid) {
    const { attemptId } = await ok(checkout(id));
    assert.equal((await ok(check(attemptId))).status, "PAID");
  }
  return id;
}
const processPaper = {
  action: "process",
  version: 2,
  categoryId: String(paper),
  recyclableKg: "3",
  nonRecyclableKg: "0.001",
};
const processGlass = {
  action: "process",
  version: 3,
  categoryId: String(glass),
  recyclableKg: "0",
  nonRecyclableKg: "2",
};
const finish = { action: "complete", version: 4 };
const sorting = (id: string, body: object, token = operator.token) =>
  api(recycle + "/" + id, token, "PATCH", body);
const assignedDetail = (id: string) => ok(api("/operator/requests/" + id, operator.token));
const forOwner = (id: string) => ok(api("/requests/" + id, customer.token));
const centerStore = () => db().collection("recyclingCenters");
const queueFor = (id: string, status = "PAID") =>
  ok(api(recycle + "?search=" + id + "&status=" + status, operator.token));

test("Only the assigned Operator can open the queue and sort or complete a pickup", async () => {
  const id = await sortingFixture();
  const different = await actor("OPERATOR");
  for (const [token, status] of [
    ["", 401],
    [customer.token, 403],
    [admin.token, 403],
    [different.token, 404],
  ] as const) {
    for (const cmd of [processPaper, finish])
      assert.equal((await sorting(id, cmd, token)).status, status);
    if (status !== 404) assert.equal((await api(recycle, token)).status, status);
  }
  assert.deepEqual(await ok(api(recycle, different.token)), []);
  assert.equal((await api(recycle + "?operatorId=" + operator.id, operator.token)).status, 400);
  assert.equal((await api(recycle + "?status=COLLECTED", operator.token)).status, 400);
  assert.equal((await api("/requests/" + id, other.token)).status, 404);
  assert.equal((await assignedDetail(id)).recyclingVersion, 2);
  const [row] = await queueFor(id);
  assert.equal(row._id, id);
  assert.doesNotMatch(
    JSON.stringify(row),
    /transactionId|validationId|customerSnapshot|receipt|paymentAttemptId/,
  );
  assert.equal((await forOwner(id)).recyclingVersion, undefined);
});
test("Unpaid, pending and inconsistent payment records cannot enable recycling", async () => {
  const id = await sortingFixture(false);
  assert.equal((await sorting(id, { ...processPaper, version: 0 })).status, 409);
  const { attemptId } = await ok(checkout(id));
  assert.equal((await sorting(id, { ...processPaper, version: 1 })).status, 409);
  await ok(check(attemptId));
  for (const change of [
    { amountMinor: 1 },
    { validationId: "" },
    { requestId: paper },
    { status: "FAILED" },
    { customerId: other.id },
    { currency: "USD" },
  ]) {
    const original = await payments().findOne({ attemptId });
    await payments().updateOne({ attemptId }, { $set: change });
    assert.equal((await sorting(id, processPaper)).status, 409);
    assert.deepEqual(await queueFor(id), []);
    assert.equal((await assignedDetail(id)).recyclingVersion, undefined);
    await payments().replaceOne({ attemptId }, original!);
  }
});
test("Reject invalid weights, categories, status overrides and client-supplied collection facts", async () => {
  const id = await sortingFixture();
  for (const change of [
    { recyclableKg: "-1" },
    { nonRecyclableKg: "0.0011" },
    { recyclableKg: 3 },
    { recyclableKg: "1e0" },
    { actualGrams: 3001 },
    { processingStatus: "OTHER" },
    { processedBy: other.id },
    { notes: "x".repeat(601) },
    { action: "skip" },
    { version: -1 },
  ]) {
    assert.equal((await sorting(id, { ...processPaper, ...change })).status, 400);
  }
  for (const change of [
    { recyclableKg: "3.001" },
    { recyclableKg: "2.999" },
    { categoryId: String(new mongoose.Types.ObjectId()) },
  ])
    assert.equal((await sorting(id, { ...processPaper, ...change })).status, 422);
  assert.equal((await pickup(id))?.decisionVersion, 2);
});
test("Inactive or missing centers fail. A saved center name survives edits and staff notes stay private", async () => {
  const id = await sortingFixture();
  const _id = new mongoose.Types.ObjectId();
  const body = { ...processPaper, centerId: String(_id), notes: "  Internal note  " };
  assert.equal((await sorting(id, body)).status, 422);
  await centerStore().insertOne({
    _id,
    nameKey: "north",
    name: "North",
    active: false,
    revision: 1,
  });
  assert.equal((await sorting(id, body)).status, 422);
  await centerStore().updateOne({ _id }, { $set: { active: true } });
  await ok(sorting(id, body));
  await centerStore().updateOne({ _id }, { $set: { active: false, name: "Renamed" } });
  const view = await forOwner(id);
  const review = await ok(api("/admin/requests/" + id, admin.token));
  const detail = await assignedDetail(id);
  for (const data of [view, review, detail]) {
    const p = data.items[0].processing;
    assert.equal(data.items[0].processingStatus, "PROCESSED");
    assert.equal(p.centerName, "North");
    assert.equal(p.recyclableGrams, 3000);
    assert.equal(p.nonRecyclableGrams, 1);
    assert.ok(p.processedAt);
    assert.equal(p.processedBy, undefined);
    assert.equal(data.items[1].processingStatus, "PENDING");
  }
  assert.equal(view.items[0].processing.notes, undefined);
  for (const token of [admin.token, operator.token]) {
    const shared = await ok(api("/requests/" + id, token));
    assert.equal(shared.items[0].processing.notes, undefined);
    assert.equal(shared.recyclingVersion, undefined);
  }
  assert.equal(review.items[0].processing.notes, "Internal note");
  assert.equal(detail.items[0].processing.notes, "Internal note");
  assert.equal((await centerStore().findOne({ _id }))?.processingUses, 1);
});
test("Pending materials block completion and saved weights cannot be overwritten", async () => {
  const id = await sortingFixture();
  assert.equal((await sorting(id, { ...finish, version: 2 })).status, 409);
  await ok(sorting(id, processPaper));
  assert.equal((await sorting(id, { ...finish, version: 3 })).status, 409);
  assert.equal((await sorting(id, { ...processPaper, version: 3 })).status, 409);
  assert.equal((await sorting(id, { ...processGlass, version: 2 })).status, 409);
  assert.equal((await pickup(id))?.requestStatus, "PAID");
});
test("Zero collected grams must be processed explicitly and a center is optional", async () => {
  const id = await sortingFixture(true, 0);
  await ok(sorting(id, processPaper));
  assert.equal((await sorting(id, processGlass)).status, 422);
  await ok(sorting(id, { ...processGlass, nonRecyclableKg: "0" }));
  const row = await pickup(id);
  assert.equal(row?.items[1].processing.centerId, undefined);
  assert.equal(row?.items[1].processing.nonRecyclableGrams, 0);
  await ok(sorting(id, finish));
});
test("Concurrent sorting and completion save once, retain the receipt and notify only the owner", async () => {
  const id = await sortingFixture();
  const initial = await pickup(id);
  for (const cmd of [processPaper, processGlass, finish]) {
    const results = await Promise.all([sorting(id, cmd), sorting(id, cmd)]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  }
  const detail = await assignedDetail(id);
  assert.equal(detail.recyclingVersion, undefined);
  assert.equal(detail.paymentStatus, "PAID");
  assert.equal(detail.requestStatus, "COMPLETED");
  assert.equal(detail.history.at(-1).event, "Recycling completed");
  assert.equal(
    detail.history.filter((h: { event: string }) => h.event.startsWith("Sorted ")).length,
    2,
  );
  const final = await pickup(id);
  assert.equal(final?.completedBy, operator.id);
  assert.ok(final?.completedAt instanceof Date);
  assert.equal(final?.paymentAttemptId, initial?.paymentAttemptId);
  assert.equal(final?.finalFeeMinor, initial?.finalFeeMinor);
  assert.equal((await ok(read(initial?.paymentAttemptId))).status, "PAID");
  assert.deepEqual(await queueFor(id), []);
  assert.equal((await queueFor(id, "COMPLETED"))[0]._id, id);
  assert.equal((await sorting(id, { ...finish, version: 5 })).status, 409);
  const notices = await db()
    .collection("notifications")
    .find({ eventKey: id + ":recycling-completed" })
    .toArray();
  assert.deepEqual(
    notices.map((n) => n.userId),
    [customer.id],
  );
});
test("Completion rechecks the receipt, actual grams and all processed records", async () => {
  const id = await sortingFixture();
  await ok(sorting(id, processPaper));
  await ok(sorting(id, processGlass));
  const row = await pickup(id);
  for (const change of [
    { paymentAttemptId: "unknown" },
    { "items.1.processing.recyclableGrams": 1 },
    { "items.1.actualGrams": -1 },
    { "items.0.processingStatus": "OTHER" },
    { items: [] },
  ]) {
    await pickups().updateOne({ _id: oid(id) }, { $set: change });
    assert.equal((await sorting(id, finish)).status, 409);
    await pickups().replaceOne({ _id: oid(id) }, row!);
  }
});
test("If the completion notification fails, the entire transition rolls back", async (t) => {
  const id = await sortingFixture();
  await ok(sorting(id, processPaper));
  await ok(sorting(id, processGlass));
  const { Notification } = await import("../src/app/modules/notifications/notification.service.js");
  const fail = t.mock.method(Notification, "insertMany", async () => {
    throw Error("Test rollback");
  });
  try {
    assert.equal((await sorting(id, finish)).status, 500);
  } finally {
    fail.mock.restore();
  }
  assert.equal((await pickup(id))?.requestStatus, "PAID");
  await ok(sorting(id, finish));
});

test("Sorting queue supports scoped search, stable order, pagination and empty results", async () => {
  const first = await sortingFixture(),
    second = await sortingFixture();
  const now = new Date();
  await pickups().updateMany(
    { _id: { $in: [oid(first), oid(second)] } },
    { $set: { "pickup.areaName": "Test (Center)", paidAt: now } },
  );
  const search = (order: string, n: number) =>
    api(
      recycle + "?limit=1&search=Test%20%28Center%29&sortOrder=" + order + "&page=" + n,
      operator.token,
    );
  const ascending = await search("asc", 1);
  const { data, meta } = await ascending.json();
  assert.equal(meta.total, 2);
  assert.equal(data[0]._id, first);
  assert.equal((await ok(search("asc", 2)))[0]._id, second);
  assert.equal((await ok(search("desc", 1)))[0]._id, second);
  assert.deepEqual(await ok(search("asc", 3)), []);
  assert.deepEqual(await ok(api(recycle + "?search=missing-area", operator.token)), []);
});

test("An unsupported historic pending amount cannot resume or issue another checkout URL", async () => {
  const { id, a } = await open();
  const before = sessions.size;
  await payments().updateOne({ attemptId: a }, { $set: { amountMinor: 999 } });
  await pickups().updateOne({ _id: oid(id) }, { $set: { finalFeeMinor: 999 } });
  const response = await api("/payments/" + a + "/resume", customer.token, "POST", {});
  assert.equal(response.status, 409);
  assert.equal(sessions.size, before);
  assert.equal((await ok(read(a))).status, "PENDING");
  assert.equal((await pickup(id))?.paymentStatus, "PENDING");
});

// Step 35.12.1 follows both fee limits through the same API and reporting path.
// Each run owns its catalog fixtures and uses a fresh customer. Staff totals
// are deltas because the rest of this suite shares the temporary replica set.
for (const [limit, kg, outside, fee, recycled] of [
  ["minimum", "1", "0.999", 1000, "0.75"],
  ["maximum", "50000", "50000.001", 50000000, "49999.75"],
] as const) {
  test("Fee boundary journey at the " + limit + " reconciles all three dashboards", async () => {
    const owner = await actor();
    const category = new mongoose.Types.ObjectId();
    const area = new mongoose.Types.ObjectId();
    const center = new mongoose.Types.ObjectId();
    const name = "Boundary " + limit;
    const fixture = { name, nameKey: name.toLowerCase(), active: true, revision: 1 };
    const categories = db().collection("wasteCategories");
    await categories.insertOne({
      ...fixture,
      _id: category,
      pricePerKgMinor: 1000,
      description: "Dry paper",
      image: { publicId: String(category), url: "https://example.test/paper" },
      acceptedExamples: ["Newspapers"],
    });
    await db()
      .collection("serviceAreas")
      .insertOne({ ...fixture, _id: area, cityOrDistrict: "Dhaka" });
    await centerStore().insertOne({ ...fixture, _id: center });
    const stats = (who: Actor) => ok(api("/dashboards/" + who.role.toLowerCase(), who.token));
    const beforeAdmin = await stats(admin);
    const beforeOperator = await stats(operator);
    const categoryId = String(category);
    const date = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
    const draft = {
      items: [{ categoryId, estimatedKg: kg }],
      pickup: {
        areaId: String(area),
        preferredDate: date,
        preferredSlot: "morning",
        address: "12 Lake Road",
      },
    };
    const { review } = await ok(api("/requests/estimate", owner.token, "POST", draft));
    const submitted = await api("/requests", owner.token, "POST", {
      draft,
      review,
      submissionId: randomUUID(),
    });
    assert.equal(submitted.status, 201);
    const { data: receipt } = await submitted.json();
    assert.equal(receipt.estimatedFeeMinor, fee);
    const id: string = receipt.id;
    const path = "/requests/" + id;
    const detail = () => ok(api(path, owner.token));
    assert.equal((await api(path, other.token)).status, 404);
    assert.equal((await detail()).requestStatus, "REQUESTED");

    // Mutating today's rate must not reprice an accepted pickup.
    await categories.updateOne(
      { _id: category },
      { $set: { pricePerKgMinor: 2000 }, $inc: { revision: 1 } },
    );
    await ok(
      api("/admin" + path + "/decision", admin.token, "PATCH", {
        action: "approve",
        version: 0,
        operatorId: operator.id,
      }),
    );
    await ok(
      api("/operator" + path + "/schedule", operator.token, "PATCH", {
        version: 1,
        confirmedDate: date,
        confirmedSlot: "afternoon",
      }),
    );
    const collect = (body: object) =>
      api("/operator" + path + "/collection", operator.token, "PATCH", body);
    const measurement = (actualKg: string) => [{ categoryId, actualKg }];
    assert.equal(
      (await collect({ action: "start", version: 2, items: measurement(outside) })).status,
      422,
    );
    assert.equal((await detail()).canCancel, true);
    await ok(collect({ action: "start", version: 2, items: measurement(kg) }));
    assert.equal((await detail()).canCancel, false);
    await ok(collect({ action: "record", version: 3, items: measurement(kg) }));
    await ok(collect({ action: "confirm", version: 4 }));
    const confirmed = await detail();
    assert.equal(confirmed.finalFeeMinor, fee);
    assert.equal(confirmed.requestStatus, "AWAITING_PAYMENT");
    assert.equal((await assignedDetail(id)).recyclingVersion, undefined);
    const { attemptId } = await ok(checkout(id, { postcode: "1230" }, owner.token));
    assert.equal(sessions.get(attemptId)?.get("total_amount"), (fee / 100).toFixed(2));
    assert.equal((await ok(check(attemptId, owner.token))).status, "PAID");
    assert.equal((await ipn(attemptId)).status, 200);
    assert.equal((await read(attemptId, other.token)).status, 404);
    const split = {
      action: "process",
      categoryId,
      version: (await assignedDetail(id)).recyclingVersion,
      centerId: String(center),
      recyclableKg: recycled,
      nonRecyclableKg: "0.25",
    };
    assert.equal((await sorting(id, { ...split, nonRecyclableKg: "0.249" })).status, 422);
    const sorted = await ok(sorting(id, split));
    await ok(sorting(id, { action: "complete", version: sorted.version }));
    assert.equal((await ipn(attemptId)).status, 200);
    const grams = Number(kg) * 1000;
    for (const view of [
      await detail(),
      await assignedDetail(id),
      await ok(api("/admin" + path, admin.token)),
    ]) {
      assert.equal(view.requestStatus, "COMPLETED");
      assert.equal(view.paymentStatus, "PAID");
      assert.equal(view.finalFeeMinor, fee);
      assert.equal(view.items[0].processing.recyclableGrams, grams - 250);
      assert.equal(view.items[0].processing.nonRecyclableGrams, 250);
      assert.equal(view.items[0].processing.centerName, name);
      assert.deepEqual(
        [...new Set(view.history.map((h: { to: string }) => h.to))],
        [
          "REQUESTED",
          "APPROVED",
          "SCHEDULED",
          "COLLECTED",
          "AWAITING_PAYMENT",
          "PAID",
          "COMPLETED",
        ],
      );
    }
    const mine = await stats(owner);
    const staff = await stats(operator);
    const totals = await stats(admin);
    assert.equal(mine.totalPaidMinor, fee);
    assert.equal(mine.collectedGrams, grams);
    assert.equal(staff.collectedGrams - beforeOperator.collectedGrams, grams);
    assert.equal(staff.totalRevenueMinor, undefined);
    assert.equal(totals.totalRevenueMinor - beforeAdmin.totalRevenueMinor, fee);
    assert.equal(totals.collectedGrams - beforeAdmin.collectedGrams, grams);
    assert.equal(totals.recyclableGrams - beforeAdmin.recyclableGrams, grams - 250);
    assert.equal(totals.nonRecyclableGrams - beforeAdmin.nonRecyclableGrams, 250);
  });
}
