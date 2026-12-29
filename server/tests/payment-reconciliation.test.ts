import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { verifySession } from "../src/app/modules/payments/sslcommerz.js";

const order = { attemptId: "SW" + "a".repeat(26), amountMinor: 9505 };
const key = "fixture-session";
const store = "test-store";
const fields = { tran_id: order.attemptId, amount: "95.05", currency: "BDT" };
const failed = { ...fields, APIConnect: "DONE", sessionkey: key, status: "FAILED" };
const cancelled = { ...fields, status: "CANCELLED" };
const details = { APIConnect: "DONE", no_of_trans_found: 1, element: [cancelled] };
const expected = { status: "UNPAID", reason: "cancelled" };
const network = globalThis.fetch;
const settings = {
  NODE_ENV: "test",
  SSLCOMMERZ_SANDBOX_STORE_ID: store,
  SSLCOMMERZ_SANDBOX_STORE_PASSWORD: "offline-only",
  SSLCOMMERZ_CALLBACK_ORIGIN: "https://example.test",
};
const previous = Object.keys(settings).map((k) => [k, process.env[k]] as const);

before(() => { Object.assign(process.env, settings); });
after(() => {
  globalThis.fetch = network;
  for (const [name, value] of previous) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

// Verify request structure outside fetch so a swallowed assertion cannot pass a negative test.
async function run(replies: unknown[], outcome?: object, validation = false) {
  const requests: URL[] = [];
  const options: Array<RequestInit | undefined> = [];
  globalThis.fetch = async (input, init) => {
    requests.push(new URL(String(input)));
    options.push(init);
    const reply = replies[requests.length - 1];
    if (reply === "timeout") throw new Error("Simulated provider timeout");
    if (reply === "malformed") return new Response("{");
    if (reply === "http-error") return new Response(null, { status: 503 });
    return Response.json(reply);
  };
  try {
    const result = verifySession(order, key);
    if (outcome) assert.deepEqual(await result, outcome);
    else await assert.rejects(result, /could not confirm/);
    assert.equal(requests.length, replies.length);
    for (const [i, url] of requests.entries()) {
      const validate = validation && i === 1;
      assert.equal(url.origin, "https://sandbox.sslcommerz.com");
      assert.equal(url.pathname, validate
        ? "/validator/api/validationserverAPI.php"
        : "/validator/api/merchantTransIDvalidationAPI.php");
      assert.equal(options[i]?.redirect, "error");
      assert.equal(options[i]?.cache, "no-store");
      assert.equal(options[i]?.method ?? "GET", "GET");
      const p = url.searchParams;
      assert.equal(p.get("format"), "json");
      assert.equal(p.get("store_id"), store);
      assert.equal(p.get("store_passwd"), settings.SSLCOMMERZ_SANDBOX_STORE_PASSWORD);
      assert.equal(p.get("sessionkey"), i === 0 ? key : null);
      assert.equal(p.get("tran_id"), i === 1 && !validate ? order.attemptId : null);
      assert.equal(p.get("val_id"), validate ? "v1" : null);
    }
  } finally {
    globalThis.fetch = network;
  }
}

test("A matching transaction distinguishes cancellation from a failed session", async () => {
  await run([failed, details], expected);
  await run([failed, { ...details, no_of_trans_found: "1", element: [
    { ...cancelled, sessionkey: key, store_id: store, currency_amount: "95.05" },
  ] }], expected);
});

test("A matching failed transaction is still a failure", async () => {
  await run([failed, { ...details, element: [{ ...fields, status: "FAILED" }] }],
    { status: "FAILED", reason: "failed" });
});

test("Direct cancellation, expiry and unresolved sessions need no second call", async () => {
  await run([{ ...failed, status: "CANCELLED" }], expected);
  await run([{ ...failed, status: "EXPIRED" }], { status: "FAILED", reason: "expired" });
  for (const status of ["PENDING", "UNATTEMPTED"])
    await run([{ ...failed, status }], { status: "PENDING" });
});

test("An invalid session cannot start a transaction lookup", async () => {
  for (const change of [
    { APIConnect: "FAILED" }, { APIConnect: undefined }, { sessionkey: "another" },
    { tran_id: "another" }, { amount: "95.04" }, { store_id: "another" }, { currency: "USD" },
  ]) await run([{ ...failed, ...change }]);
});

test("Missing, duplicate, conflicting and unauthenticated results do not close the payment", async () => {
  for (const change of [
    { APIConnect: "FAILED" }, { APIConnect: undefined }, { store_id: "another" },
    { no_of_trans_found: 0 }, { no_of_trans_found: "2" }, { element: null },
    { element: [] }, { element: [null] }, { element: [cancelled, cancelled] },
    { element: [cancelled, { ...fields, status: "FAILED" }] },
  ]) await run([failed, { ...details, ...change }]);
});

test("Foreign records, wrong amounts and conflicting statuses never authorize payment", async () => {
  for (const change of [
    { status: "VALID" }, { status: "VALIDATED" }, { status: "PENDING" }, { status: "UNKNOWN" },
    { APIConnect: "FAILED" }, { tran_id: "wrong" }, { amount: "95.051" }, { amount: "95.04" },
    { currency: "USD" }, { currency_type: "EUR" }, { currency_amount: "0" },
    { sessionkey: "foreign" }, { store_id: "foreign" },
  ]) await run([failed, { ...details, element: [{ ...cancelled, ...change }] }]);
});

test("Unavailable or malformed second responses fail closed", async () => {
  for (const error of ["timeout", "malformed", "http-error"]) await run([failed, error]);
});

test("Successful sessions still require separate low-risk payment validation", async () => {
  const good = { ...failed, status: "VALID", val_id: "v1", bank_tran_id: "tx1", risk_level: "0" };
  await run([good, { ...good, status: "VALIDATED" }],
    { status: "PAID", transactionId: "tx1", validationId: "v1", method: "SSLCommerz" }, true);
  await run([good, { ...good, risk_level: "1" }], undefined, true);
  await run([good, { ...good, bank_tran_id: "other" }], undefined, true);
});
