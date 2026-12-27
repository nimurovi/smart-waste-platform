import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { randomBytes } from "node:crypto";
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
  validations = 0;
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
        target + (initMode === "alternate" ? "/checkout/test" : "/gwprocess/v4/gw.php") +
        "?SESSIONKEY=s" + id,
    });
  }
  const validation = url.pathname === "/validator/api/validationserverAPI.php";
  if (!validation) assert.equal(url.pathname, "/validator/api/merchantTransIDvalidationAPI.php");
  const id = params.get(validation ? "val_id" : "sessionkey")!.slice(1);
  assert.ok(sessions.has(id));
  const amount = sessions.get(id)!.get("total_amount");
  if (validation) validations++;
  return Response.json({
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
    const resumed = await ok(api("/payments/" + first.attemptId + "/resume", customer.token, "POST", {}));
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
  ]) assert.equal(validCheckout(url), false, url);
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
