import { customerPhotoCases } from "./customer-photo.cases.js";
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import type { Server } from "node:http";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import type { Auth, UserRole } from "../src/app/modules/auth/auth.js";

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
    method: "POST", headers: {
      origin, "Content-Type": "application/json", ...(cookie ? { cookie } : {}),
    }, body: JSON.stringify(data),
  });
}

async function actor(role: UserRole = "CUSTOMER") {
  const email = randomBytes(10).toString("hex") + "@example.test";
  const password = randomBytes(16).toString("hex");
  const created = await post("sign-up/email", {
    email, password, name: "Account " + role, phone: "+8801700000000",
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
  const { token } = await response.json() as { token: string };
  assert.ok(token);
  const { payload } = await auth.api.verifyJWT({ body: { token } });
  assert.ok(payload);
  assert.equal(payload.sub, user._id.toHexString());
  assert.equal(typeof payload.sid, "string");
  assert.ok(!("email" in payload || "role" in payload || "token" in payload));
  return { email, password, role, token, cookie, id: payload.sub, sid: String(payload.sid) };
}

type Actor = Awaited<ReturnType<typeof actor>>;
let customer: Actor, other: Actor, operator: Actor, second: Actor, admin: Actor;
const requestId = new mongoose.Types.ObjectId();

before(async () => {
  replica = await MongoMemoryReplSet.create({ replSet: { count: 1, ip: "127.0.0.1" } });
  const uri = replica.getUri("access_test");
  assert.equal(new URL(uri).hostname, "127.0.0.1");
  Object.assign(process.env, {
    NODE_ENV: "test", DATABASE_URL: uri, CLIENT_URL: origin,
    BETTER_AUTH_URL: "http://localhost:5000", BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
    CLOUDINARY_CLOUD_NAME: "test", CLOUDINARY_API_KEY: "test", CLOUDINARY_API_SECRET: "test",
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
  second = await actor("OPERATOR");
  admin = await actor("ADMIN");
  await db().collection("collectionRequests").insertMany([
    { _id: requestId, customerId: customer.id, operatorId: operator.id,
      requestNumber: "SW-101", requestStatus: "APPROVED", privateNote: "internal",
      items: [{ categoryName: "Glass" }, { categoryName: "Paper" }], createdAt: new Date() },
    { customerId: other.id, operatorId: second.id,
      requestNumber: "SW-102", requestStatus: "SCHEDULED", createdAt: new Date() },
  ]);
});

after(async () => {
  server?.closeAllConnections();
  server?.close();
  try { await mongoose.disconnect(); } finally { await replica?.stop(); }
});

test("Health stays public. Session cookies alone cannot authorize the private API", async () => {
  assert.equal((await api("/health")).status, 200);
  assert.equal((await fetch(base + "/api/auth/token")).status, 401);
  const response = await fetch(base + "/api/v1/me", { headers: { cookie: customer.cookie } });
  assert.equal(response.status, 401);
  assert.equal(response.headers.get("www-authenticate"), "Bearer");
  for (const url of ["/me", "/dashboards/admin", "/requests", "/requests/" + requestId]) {
    assert.equal((await api(url)).status, 401);
  }
});

test("Missing, malformed and modified bearer tokens are rejected", async () => {
  const parts = customer.token.split(".");
  const valid = parts[2]!;
  parts[2] = (valid.startsWith("A") ? "B" : "A") + valid.slice(1);
  for (const token of ["missing", "x.y.z", parts.join(".")]) {
    assert.equal((await api("/me", token)).status, 401);
  }
});

test("Correctly signed but expired, unrelated or mismatched claims are rejected", async () => {
  const now = Math.floor(Date.now() / 1000);
  for (const changes of [
    { exp: now - 10, iat: now - 60 }, { iss: "https://other.example" },
    { aud: "other-service" }, { sid: other.sid }, { sid: "missing" }, { sub: other.id },
  ]) {
    const { token } = await auth.api.signJWT({ body: {
      payload: { iat: now, exp: now + 120, sub: customer.id, sid: customer.sid, ...changes },
    } });
    assert.equal((await api("/me", token)).status, 401);
  }
});

test("Only the matching role can open each dashboard, across all nine combinations", async () => {
  for (const who of [customer, operator, admin]) {
    const account = await api("/me", who.token);
    assert.equal(account.status, 200);
    const { data } = await account.json();
    assert.equal(data.id, who.id);
    assert.equal(data.role, who.role);
    assert.deepEqual(Object.keys(data).sort(), ["email", "id", "name", "phone", "role"]);
    for (const role of ["ADMIN", "OPERATOR", "CUSTOMER"]) {
      const res = await api("/dashboards/" + role.toLowerCase(), who.token);
      assert.equal(res.status, role === who.role ? 200 : 403);
      if (res.ok) {
        const overview = (await res.json()).data;
        assert.equal(overview.total, who.role === "ADMIN" ? 2 : 1);
        assert.equal(overview.counts.APPROVED, 1);
        if (who.role !== "ADMIN") assert.equal(overview.counts.SCHEDULED, undefined);
      }
    }
  }
});

test("Customer and Operator request queries scope lists, totals, filters and details", async () => {
  for (const who of [customer, operator, admin]) {
    const list = await api("/requests?limit=1", who.token);
    assert.equal(list.status, 200);
    assert.equal((await list.json()).meta.total, who.role === "ADMIN" ? 2 : 1);
    const one = await api("/requests/" + requestId, who.token);
    assert.equal(one.status, 200);
    assert.ok(!("privateNote" in (await one.json()).data));
  }
  for (const who of [other, second]) {
    const list = await api("/requests?search=SW-101", who.token);
    assert.equal((await list.json()).meta.total, 0);
    assert.equal((await api("/requests/" + requestId, who.token)).status, 404);
    assert.equal((await api("/requests?operatorId=" + operator.id, who.token)).status, 400);
  }
});

test("Registration rejects missing and invalid fields and saves a verifiable password hash", async () => {
  const data = { name: "Test Customer", email: "field-test@example.test",
    password: randomBytes(16).toString("hex"), phone: "+8801700000000" };
  for (const field of Object.keys(data)) {
    const res = await post("sign-up/email", { ...data, [field]: undefined });
    assert.equal(res.status, 400);
  }
  for (const changes of [{ name: " " }, { email: "invalid" }, { password: "        " }, { phone: "123" }]) {
    const res = await post("sign-up/email", { ...data, ...changes });
    assert.equal(res.status, 400);
  }
  assert.equal(await db().collection("user").countDocuments({ email: data.email }), 0);
  const user = await db().collection("user").findOne({ email: customer.email });
  assert.ok(user && !("password" in user));
  const account = await db().collection("account").findOne({ userId: user._id, providerId: "credential" });
  assert.ok(account && typeof account.password === "string" && account.password !== customer.password);
  const { verifyPassword } = await import("better-auth/crypto");
  assert.ok(await verifyPassword({ hash: account.password, password: customer.password }));
});

test("No role can rewrite its own role or activation through Better Auth", async () => {
  for (const who of [customer, operator, admin]) {
    const role = who.role === "ADMIN" ? "CUSTOMER" : "ADMIN";
    const change = await post("update-user", { role, isActive: false }, who.cookie);
    assert.equal(change.status, 400);
    const saved = await db().collection("user").findOne({ _id: oid(who.id) });
    assert.equal(saved?.role, who.role);
    assert.equal(saved?.isActive, true);
  }
});

test("Reassignment immediately transfers access between existing Operator sessions", async () => {
  const pickups = db().collection("collectionRequests");
  await pickups.updateOne({ _id: requestId }, { $set: { operatorId: second.id } });
  assert.equal((await api("/requests/" + requestId, operator.token)).status, 404);
  assert.equal((await api("/requests/" + requestId, second.token)).status, 200);
  assert.equal((await (await api("/requests", operator.token)).json()).meta.total, 0);
});

test("Customer profile edits cannot change the account ID, role, email or active status", async () => {
  const changes = { name: "Saved Name", phone: "+8801700000001" };
  for (const extra of [{ role: "ADMIN" }, { id: other.id }, { email: "other@example.test" }, { isActive: false }]) {
    assert.equal((await api("/me", customer.token, "PATCH", { ...changes, ...extra })).status, 400);
  }
  assert.equal((await api("/me", operator.token, "PATCH", changes)).status, 403);
  assert.equal((await api("/me", customer.token, "PATCH", changes)).status, 200);
  assert.equal((await (await api("/me", customer.token)).json()).data.name, changes.name);
  assert.notEqual((await (await api("/me", other.token)).json()).data.name, changes.name);
});

test("Current role, deactivation and deleted accounts take effect for issued tokens", async () => {
  const user = await actor("ADMIN");
  const people = db().collection("user");
  const key = { _id: oid(user.id) };
  await people.updateOne(key, { $set: { role: "CUSTOMER" } });
  assert.equal((await api("/dashboards/admin", user.token)).status, 403);
  await people.updateOne(key, { $set: { isActive: false } });
  assert.equal((await api("/me", user.token)).status, 403);
  const blocked = await post("sign-in/email", { email: user.email, password: user.password });
  assert.equal(blocked.status, 403);
  await people.deleteOne(key);
  assert.equal((await api("/me", user.token)).status, 401);
});

test("Expired sessions and logout revoke outstanding JWTs immediately", async () => {
  await db().collection("session").updateOne({ _id: oid(other.sid) }, { $set: { expiresAt: new Date(0) } });
  assert.equal((await api("/me", other.token)).status, 401);
  assert.equal((await post("sign-out", {}, customer.cookie)).status, 200);
  assert.equal((await api("/me", customer.token)).status, 401);
  assert.equal((await api("/me", admin.token)).status, 200);
});

customerPhotoCases(() => base, actor);
