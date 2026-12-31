import assert from "node:assert/strict";
import { test } from "node:test";
import { sandboxCallback } from "../src/app/modules/payments/sandbox-policy.js";
import { openSession, sandbox, validCheckout, verifySession } from "../src/app/modules/payments/sslcommerz.js";

const backend = "demo-api.example.test";
const callback = "https://" + backend;
const hosted = {
  NODE_ENV: "production",
  VERCEL: "1",
  VERCEL_ENV: "production",
  VERCEL_PROJECT_PRODUCTION_URL: backend,
  SW_PAYMENT_MODE: "vercel-sandbox-demo",
  SSLCOMMERZ_CALLBACK_ORIGIN: callback,
  SSLCOMMERZ_SANDBOX_STORE_ID: "demo-store",
  SSLCOMMERZ_SANDBOX_STORE_PASSWORD: "offline-only",
};
const gateway = "https://sandbox.sslcommerz.com";
const order = { attemptId: "SW" + "b".repeat(26), amountMinor: 50000 };
const contact = {
  name: "Example Customer", email: "customer@example.test", phone: "01700000000",
  city: "Dhaka", address: "Demo Street", postcode: "1230",
};
const error503 = { statusCode: 503 };

test("Local HTTPS callbacks keep working without hosted demo configuration", () => {
  for (const NODE_ENV of ["test", "development"]) {
    assert.equal(sandboxCallback({ NODE_ENV, SSLCOMMERZ_CALLBACK_ORIGIN: callback + "/" }), callback);
    assert.throws(() => sandboxCallback({ NODE_ENV, SSLCOMMERZ_CALLBACK_ORIGIN: "http://" + backend }), error503);
  }
});

test("Production stays disabled unless the backend explicitly enables the Vercel demo", () => {
  assert.throws(() => sandboxCallback({ NODE_ENV: "production", SSLCOMMERZ_CALLBACK_ORIGIN: callback }), error503);
  for (const SW_PAYMENT_MODE of [undefined, "", "live", "true", "sandbox", "vercel-sandbox-demo "]) {
    assert.throws(() => sandboxCallback({ ...hosted, SW_PAYMENT_MODE }), error503);
  }
  assert.equal(sandboxCallback(hosted), callback);
});

test("Previews, missing system variables and local attempts to opt in are rejected", () => {
  for (const override of [
    { VERCEL: undefined }, { VERCEL: "0" }, { VERCEL_ENV: "preview" }, { VERCEL_ENV: "development" },
    { VERCEL_ENV: undefined }, { VERCEL_PROJECT_PRODUCTION_URL: undefined }, { NODE_ENV: "test" },
    { NODE_ENV: "development", VERCEL: undefined, VERCEL_ENV: undefined },
  ]) assert.throws(() => sandboxCallback({ ...hosted, ...override }), error503);
});

test("Only the exact HTTPS production hostname of the backend receives callbacks", () => {
  for (const SSLCOMMERZ_CALLBACK_ORIGIN of [
    undefined, "", "http://" + backend, "https://frontend.example.test", callback + ".other.test",
    callback + "/path", callback + "?test=1", callback + "#fragment", callback + ":8443",
    "https://someone@" + backend, "https://127.0.0.1",
  ]) assert.throws(() => sandboxCallback({ ...hosted, SSLCOMMERZ_CALLBACK_ORIGIN }), error503);
  assert.equal(sandboxCallback({ ...hosted, SSLCOMMERZ_CALLBACK_ORIGIN: callback + "/" }), callback);
});

type Mock = (url: URL, options?: RequestInit) => Response;
async function simulate(reply: Mock, check: () => Promise<void>) {
  const network = globalThis.fetch;
  const previous = Object.keys(hosted).map(k => [k, process.env[k]] as const);
  try {
    Object.assign(process.env, hosted);
    globalThis.fetch = async (input, init) => reply(new URL(String(input)), init);
    await check();
  } finally {
    globalThis.fetch = network;
    for (const [k, v] of previous) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

test("Missing credentials or an unapproved deployment stop both operations before network access", async () => {
  let calls = 0;
  await simulate(() => { calls++; return Response.json({}); }, async () => {
    for (const key of ["SSLCOMMERZ_SANDBOX_STORE_PASSWORD", "SSLCOMMERZ_SANDBOX_STORE_ID", "SW_PAYMENT_MODE", "VERCEL_ENV"]) {
      Object.assign(process.env, hosted);
      delete process.env[key];
      assert.throws(sandbox, error503);
      await assert.rejects(openSession(order, contact), error503);
      await assert.rejects(verifySession(order, "s1"), error503);
    }
  });
  assert.equal(calls, 0);
});

test("Simulated demo checkout uses sandbox, BDT and all four backend callback URLs", async () => {
  const page = gateway + "/EasyCheckOut/test";
  let calls = 0;
  await simulate((url, init) => {
    calls++;
    assert.equal(url.href, gateway + "/gwprocess/v4/api.php");
    assert.equal(init?.method, "POST");
    assert.equal(init?.redirect, "error");
    const fields = init?.body;
    assert.ok(fields instanceof URLSearchParams);
    assert.equal(fields.get("currency"), "BDT");
    assert.equal(fields.get("total_amount"), "500.00");
    assert.equal(fields.get("tran_id"), order.attemptId);
    const base = callback + "/api/v1/payments";
    for (const suffix of ["success", "fail", "cancel"])
      assert.equal(fields.get(suffix + "_url"), base + "/return/" + order.attemptId + "/" + suffix);
    assert.equal(fields.get("ipn_url"), base + "/ipn");
    return Response.json({status: "SUCCESS", sessionkey: "s1", GatewayPageURL: page});
  }, async () => {
    assert.deepEqual(await openSession(order, contact), { sessionKey: "s1", hostedUrl: page });
  });
  assert.equal(calls, 1);
});

test("Demo checkout cannot redirect to the live payment gateway", async () => {
  const live = "https://securepay.sslcommerz.com/checkout";
  assert.equal(validCheckout(live), false);
  await simulate(() => Response.json({ status: "SUCCESS", sessionkey: "s", GatewayPageURL: live }), async () => {
    await assert.rejects(openSession(order, contact), { statusCode: 502 });
  });
});

test("Hosted demo settlement still requires a matching low-risk sandbox validation", async () => {
  const good = { status: "VALID", sessionkey: "s1", val_id: "v1", bank_tran_id: "t1", risk_level: "0",
    tran_id: order.attemptId, amount: "500.00", currency: "BDT" };
  for (const change of [{ amount: "499.99" }, { risk_level: "1" }, { currency: "USD" }, { tran_id: "other" }, {}]) {
    let calls = 0;
    await simulate((url, init) => {
      calls++;
      assert.equal(url.origin, gateway);
      assert.equal(init?.redirect, "error");
      if (calls === 1) {
        assert.equal(url.pathname, "/validator/api/merchantTransIDvalidationAPI.php");
        return Response.json(good);
      }
      assert.equal(url.pathname, "/validator/api/validationserverAPI.php");
      assert.equal(url.searchParams.get("val_id"), good.val_id);
      return Response.json({ ...good, ...change });
    }, async () => {
      if (Object.keys(change).length) await assert.rejects(verifySession(order, "s1"), { statusCode: 502 });
      else assert.equal((await verifySession(order, "s1")).status, "PAID");
    });
    assert.equal(calls, 2);
  }
});
