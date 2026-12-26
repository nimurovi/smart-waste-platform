import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import type { Server } from "node:http";
import { after, before, test } from "node:test";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import { Writable } from "node:stream";
import "./offline.mjs";

const root = "/admin/operators";
const db = () => mongoose.connection.db!;
const oid = (id: string) => new mongoose.Types.ObjectId(id);
const secret = () => randomBytes(18).toString("hex");
const draft = () => ({
  name: "Morgan West",
  phone: "+8801700000000",
  email: secret() + "@example.test",
  password: secret(),
});
let server: Server | undefined;
let replica: MongoMemoryReplSet | undefined;
let base: string;
let admin: string, customer: string, staff: string, adminId: string, customerId: string;
const record = draft();

function auth(path: string, body: object) {
  return fetch(base + "/api/auth/" + path, {
    method: "POST",
    headers: { origin: "http://localhost:3000", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
async function login({ email, password }: { email: string; password: string }) {
  const res = await auth("sign-in/email", { email, password });
  assert.equal(res.status, 200);
  const cookie = res.headers.get("set-cookie")?.split(";")[0];
  assert.ok(cookie);
  const token = await fetch(base + "/api/auth/token", { headers: { cookie } });
  assert.equal(token.status, 200);
  return String((await token.json()).token);
}

function api(path = root, method = "GET", body?: object, token = admin) {
  const headers = new Headers();
  if (token) headers.set("Authorization", "Bearer " + token);
  if (body && !(body instanceof FormData)) headers.set("Content-Type", "application/json");
  return fetch(base + "/api/v1" + path, {
    method,
    headers,
    ...(body ? { body: body instanceof FormData ? body : JSON.stringify(body) } : {}),
  });
}
async function create(input = draft()) {
  const res = await api(root, "POST", input);
  assert.equal(res.status, 201);
  assert.equal(res.headers.get("set-cookie"), null);
  const { data } = await res.json();
  assert.ok(!("password" in data));
  return String(data.id);
}

before(async () => {
  replica = await MongoMemoryReplSet.create({ replSet: { count: 1, ip: "127.0.0.1" } });
  process.env.DATABASE_URL = replica.getUri("operators_test");
  await mongoose.connect(process.env.DATABASE_URL);
  const { default: app } = await import("../src/app.js");
  const { default: createAuth } = await import("../src/app/modules/auth/auth.js");
  const service = createAuth();
  await service.$context;
  (await import("../src/app/modules/auth/auth.route.js")).default(service);
  (await import("../src/app/modules/access/access.route.js")).registerAccessRoutes(service);
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  base = "http://127.0.0.1:" + address.port;
  for (const role of ["ADMIN", "CUSTOMER", "OPERATOR"]) {
    const data = role === "CUSTOMER" ? record : draft();
    const response = await auth("sign-up/email", data);
    assert.equal(response.status, 200);
    const id = (await response.json()).user.id;
    await db()
      .collection("user")
      .updateOne({ _id: oid(id) }, { $set: { role } });
    const token = await login(data);
    if (role === "ADMIN") {
      admin = token;
      adminId = id;
    }
    if (role === "CUSTOMER") {
      customer = token;
      customerId = id;
    }
    if (role === "OPERATOR") staff = token;
  }
});
after(async () => {
  server?.closeAllConnections();
  server?.close();
  try {
    await mongoose.disconnect();
  } finally {
    await replica?.stop();
  }
});

test("All management endpoints require Admin, including photo and status changes", async () => {
  for (const token of ["", customer, staff]) {
    for (const [method, path] of [
      ["GET", ""],
      ["POST", ""],
      ["GET", "/id"],
      ["PATCH", "/id"],
      ["PATCH", "/id/status"],
      ["DELETE", "/id"],
      ["PUT", "/id/photo"],
      ["DELETE", "/id/photo"],
    ] as const) {
      assert.equal((await api(root + path, method, undefined, token)).status, token ? 403 : 401);
    }
  }
});

test("Creation validates all four fields, rejects mass assignment and never promotes an existing user", async () => {
  for (const bad of [
    { name: "  " },
    { email: "bad" },
    { phone: "123" },
    { password: "short" },
    { password: "x".repeat(129) },
    { role: "ADMIN" },
    { isActive: false },
    { phone: undefined },
  ]) {
    assert.equal((await api(root, "POST", { ...draft(), ...bad })).status, 400);
  }
  assert.equal(
    (await api(root, "POST", { ...record, email: " " + record.email.toUpperCase() + " " })).status,
    409,
  );
  assert.equal((await db().collection("user").findOne({ email: record.email }))?.role, "CUSTOMER");
});

test("Concurrent creates leave one normalised Operator, one hash and the original Admin session", async () => {
  const input = draft();
  const responses = await Promise.all([
    api(root, "POST", input),
    api(root, "POST", { ...input, email: input.email.toUpperCase() }),
  ]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [201, 409]);
  const people = await db().collection("user").find({ email: input.email }).toArray();
  assert.equal(people.length, 1);
  assert.equal(people[0]?.role, "OPERATOR");
  assert.ok(!("password" in people[0]!));
  const accounts = await db().collection("account").find({ userId: people[0]!._id }).toArray();
  assert.equal(accounts.length, 1);
  assert.ok(accounts[0]?.password && accounts[0].password !== input.password);
  assert.equal((await (await api("/me")).json()).data.id, adminId);
});

test("Temporary sign-in requires a new password and revokes every old session", async () => {
  const input = draft();
  await create(input);
  const token = await login(input);
  const second = await login(input);
  assert.equal(
    (await (await api("/me", "GET", undefined, token)).json()).data.mustChangePassword,
    true,
  );
  for (const path of ["/requests", "/dashboards/operator", root]) {
    assert.equal((await api(path, "GET", undefined, token)).status, 403);
  }
  const url = "/me/first-password";
  const change = { currentPassword: input.password, newPassword: secret() };
  for (const bad of [
    { newPassword: input.password },
    { newPassword: "short" },
    { currentPassword: secret() },
  ]) {
    assert.equal((await api(url, "POST", { ...change, ...bad }, token)).status, 400);
  }
  assert.equal((await api(url, "POST", change, customer)).status, 403);
  assert.equal((await api(url, "POST", change, token)).status, 200);
  for (const old of [token, second])
    assert.equal((await api("/me", "GET", undefined, old)).status, 401);
  assert.equal((await auth("sign-in/email", input)).status, 401);
  const current = await login({ ...input, password: change.newPassword });
  assert.equal((await api("/dashboards/operator", "GET", undefined, current)).status, 200);
  assert.equal((await api(url, "POST", change, current)).status, 409);
});

test("Only Operators can be read, edited, deactivated or removed by the management API", async () => {
  for (const id of [customerId, adminId, "invalid", new mongoose.Types.ObjectId().toHexString()]) {
    const url = root + "/" + id;
    assert.equal((await api(url)).status, 404);
    assert.equal((await api(url, "PATCH", { name: "Example", phone: "01234567890" })).status, 404);
    assert.equal((await api(url + "/status", "PATCH", { isActive: false })).status, 404);
    assert.equal((await api(url, "DELETE")).status, 404);
  }
});

test("Contact updates are strict. Deactivation revokes access even after reactivation", async () => {
  const input = draft();
  const url = root + "/" + (await create(input));
  const token = await login(input);
  const edit = { name: "Updated Operator", phone: "+8801700000001" };
  for (const extra of [
    { role: "ADMIN" },
    { email: "other@example.test" },
    { isActive: true },
    { phone: "" },
  ]) {
    assert.equal((await api(url, "PATCH", { ...edit, ...extra })).status, 400);
  }
  assert.equal((await api(url, "PATCH", edit)).status, 200);
  const data = (await (await api(url)).json()).data;
  assert.equal(data.name, edit.name);
  assert.equal(data.phone, edit.phone);
  assert.equal((await api(url + "/status", "PATCH", { isActive: "false" })).status, 400);
  assert.equal((await api(url + "/status", "PATCH", { isActive: false })).status, 200);
  assert.equal((await auth("sign-in/email", input)).status, 403);
  assert.equal((await api(url + "/status", "PATCH", { isActive: true })).status, 200);
  assert.equal((await api("/me", "GET", undefined, token)).status, 401);
  assert.ok(await login(input));
});

test("Directory search, status filters, totals, name order and pagination stay scoped", async () => {
  for (const name of ["Zara", "Anika", "Farid"])
    await create({ ...draft(), name: name + " Batch.21" });
  const q = root + "?search=batch.21&sortBy=name&sortOrder=asc&limit=2";
  const result = await (await api(q)).json();
  assert.equal(result.meta.totalPages, 2);
  assert.equal(result.data.operators[0].name, "Anika Batch.21");
  assert.equal(result.data.all, await db().collection("user").countDocuments({ role: "OPERATOR" }));
  const last = (await (await api(q + "&page=2")).json()).data.operators;
  assert.equal(last.length, 1);
  assert.equal(last[0].name, "Zara Batch.21");
  await api(root + "/" + last[0].id + "/status", "PATCH", { isActive: false });
  assert.equal((await (await api(q + "&status=inactive")).json()).meta.total, 1);
  assert.equal((await (await api(q + "&status=active")).json()).meta.total, 2);
  assert.equal((await (await api(root + "?search=.*")).json()).meta.total, 0);
  assert.equal((await api(root + "?role=ADMIN")).status, 400);
});

test("Details count distinct requests and actual grams only. Used accounts retain credentials and history", async () => {
  const id = await create();
  const url = root + "/" + id;
  const records = db().collection("collectionRequests");
  await records.insertMany([
    {
      operatorId: id,
      requestNumber: "R1",
      requestStatus: "COMPLETED",
      items: [{ actualGrams: 450 }, { actualGrams: 1050 }],
    },
    {
      operatorId: id,
      requestNumber: "R2",
      requestStatus: "SCHEDULED",
      items: [{ estimatedGrams: 3000 }],
    },
    {
      operatorId: "someone",
      requestNumber: "R3",
      requestStatus: "COMPLETED",
      items: [{ actualGrams: 9500 }],
    },
  ]);
  const { data, meta } = await (await api(url + "?limit=1")).json();
  assert.equal(data.collectedGrams, 1500);
  assert.equal(data.counts.COMPLETED, 1);
  assert.equal(data.records.length, 1);
  assert.equal(meta.total, 2);
  assert.ok(data.hasHistory);
  assert.equal((await (await api(url, "DELETE")).json()).data.action, "deactivated");
  assert.equal((await (await api(url)).json()).data.isActive, false);
  assert.equal(await records.countDocuments({ operatorId: id }), 2);
  assert.equal(
    await db()
      .collection("account")
      .countDocuments({ userId: oid(id) }),
    1,
  );
});

test("A prior assignment alone prevents permanent deletion", async () => {
  const id = await create();
  await db()
    .collection("collectionRequests")
    .insertOne({ operatorId: "new", history: [{ previousOperatorId: id }] });
  const result = await api(root + "/" + id, "DELETE");
  assert.equal((await result.json()).data.action, "deactivated");
});

test("Unused Operator deletion removes user, credential and sessions", async () => {
  const input = draft();
  const id = await create(input);
  const token = await login(input);
  const url = root + "/" + id;
  assert.equal((await (await api(url, "DELETE")).json()).data.action, "deleted");
  assert.equal((await api(url)).status, 404);
  assert.equal((await api("/me", "GET", undefined, token)).status, 401);
  for (const name of ["session", "account"])
    assert.equal(
      await db()
        .collection(name)
        .countDocuments({ userId: oid(id) }),
      0,
    );
  assert.equal((await auth("sign-in/email", input)).status, 401);
});

test("Optional photo uses authenticated delivery, validates uploads and deletes the stored asset (mock provider)", async (t) => {
  const cloud = (await import("../src/app/config/cloudinary.js")).default;
  const url = root + "/" + (await create());
  const photo = (mine: string) => {
    const body = new FormData();
    const bytes = Buffer.from("89504e470d0a1a0a00000000", "hex");
    body.set("image", new Blob([bytes], { type: mine }), "sample.png");
    return body;
  };
  assert.equal((await api(url + "/photo", "PUT", photo("image/jpeg"))).status, 415);
  let uploaded = "",
    destroyed = "";
  t.mock.method(
    cloud.uploader,
    "upload_stream",
    (
      options: { type: string; public_id: string },
      callback: (error: null, asset: object) => void,
    ) => {
      assert.equal(options.type, "authenticated");
      uploaded = options.public_id;
      return new Writable({
        write(_chunk, _encoding, done) {
          done();
        },
        final(done) {
          callback(null, { public_id: uploaded, secure_url: "https://example.test" });
          done();
        },
      });
    },
  );
  t.mock.method(cloud.uploader, "destroy", async (id: string) => {
    destroyed = id;
    return { result: "ok" };
  });
  assert.equal((await api(url + "/photo", "PUT", photo("image/png"))).status, 200);
  assert.ok(uploaded.startsWith("smart-waste/operator-profiles/"));
  const info = (await (await api(url)).json()).data;
  assert.ok(new URL(info.photoUrl).searchParams.has("expires_at"));
  assert.equal((await api(url + "/photo", "DELETE")).status, 200);
  assert.equal(uploaded, destroyed);
  assert.equal((await (await api(url)).json()).data.photoUrl, null);
});

test("Operator creation rolls back if the credential cannot be written", async () => {
  // This validator is applied to the temporary replica set only.
  const input = draft();
  const accounts = db().collection("account");
  const beforeCount = await accounts.countDocuments();
  await db().command({ collMod: "account", validator: { providerId: { $ne: "credential" } } });
  try {
    const response = await api(root, "POST", input);
    assert.equal(response.status, 500);
    assert.ok(!(await response.text()).includes(input.password));
    assert.equal(await db().collection("user").countDocuments({ email: input.email }), 0);
    assert.equal(await accounts.countDocuments(), beforeCount);
  } finally {
    await db().command({ collMod: "account", validator: {} });
  }
});
