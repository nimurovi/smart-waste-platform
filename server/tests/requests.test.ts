import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import type { Server } from "node:http";
import { after, before, test, mock } from "node:test";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import { Writable } from "node:stream";
import "./offline.mjs";

const root = "/requests";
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
let admin: string, customer: string, staff: string;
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

function api(path = root, method = "GET", body?: object, token = customer) {
  const headers = new Headers();
  if (token) headers.set("Authorization", "Bearer " + token);
  if (body && !(body instanceof FormData)) headers.set("Content-Type", "application/json");
  return fetch(base + "/api/v1" + path, {
    method,
    headers,
    ...(body ? { body: body instanceof FormData ? body : JSON.stringify(body) } : {}),
  });
}
before(async () => {
  replica = await MongoMemoryReplSet.create({ replSet: { count: 1, ip: "127.0.0.1" } });
  process.env.DATABASE_URL = replica.getUri("pickup_test");
  await mongoose.connect(process.env.DATABASE_URL);
  const cloud = (await import("../src/app/config/cloudinary.js")).default;
  mock.method(
    cloud.uploader,
    "upload_stream",
    (
      options: { public_id: string; type: string },
      callback: (error: Error | null, result?: object) => void,
    ) => {
      assert.equal(options.type, "authenticated");
      const id = options.public_id;
      uploads.push(id);
      return new Writable({
        write(_chunk, _encoding, done) {
          done();
        },
        final(done) {
          if (uploads.length === failAt) callback(new Error("Simulated upload failure"));
          else callback(null, { public_id: id, secure_url: "https://example.test/" + id });
          done();
        },
      });
    },
  );
  mock.method(cloud.uploader, "destroy", async (id: string) => {
    destroyed.push(id);
    return { result: "ok" };
  });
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
  await db()
    .collection("wasteCategories")
    .insertMany(
      [paper, glass, inactive].map((id, index) => ({
        _id: oid(id),
        name: ["Paper", "Glass", "Old"][index],
        nameKey: id,
        revision: 1,
        active: index !== 2,
        pricePerKgMinor: index === 0 ? 1205 : 700,
        description: "Clean",
        image: { publicId: id, url: "https://example.test/" + id },
        acceptedExamples: ["Example"],
      })),
    );
  await db()
    .collection("serviceAreas")
    .insertOne({
      _id: oid(area),
      nameKey: "central",
      name: "Central",
      cityOrDistrict: "Dhaka",
      active: true,
      revision: 1,
    });
  const other = draft();
  await auth("sign-up/email", other);
  stranger = await login(other);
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
    }
    if (role === "CUSTOMER") {
      customer = token;
    }
    if (role === "OPERATOR") staff = token;
  }
});
after(async () => {
  mock.restoreAll();
  server?.closeAllConnections();
  server?.close();
  try {
    await mongoose.disconnect();
  } finally {
    await replica?.stop();
  }
});

const uploads: string[] = [];
const destroyed: string[] = [];
let failAt = -1,
  stranger: string;
const newId = () => new mongoose.Types.ObjectId().toHexString();
const [paper, glass, inactive, area] = [newId(), newId(), newId(), newId()] as const;
const records = () => db().collection("collectionRequests");
const materials = () => db().collection("wasteCategories");
const areas = () => db().collection("serviceAreas");
const form = () => ({
  items: [
    { categoryId: paper, estimatedKg: "0.100", note: "Dry" },
    { categoryId: glass, estimatedKg: "2.005" },
  ],
  pickup: {
    areaId: area,
    preferredDate: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
    preferredSlot: "morning",
    address: "12 Lake Road",
  },
});
const quote = (data: object) => api(root + "/estimate", "POST", data);
async function ok(response: Promise<Response>) {
  const res = await response;
  const json = await res.json();
  assert.ok(res.ok, JSON.stringify(json));
  return json.data;
}
async function payload() {
  const draft = form();
  const { review } = await ok(quote(draft));
  return { draft, review, submissionId: randomUUID() };
}
const create = (data: object) => api(root, "POST", data);
const make = async () => ok(create(await payload()));
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);
function upload(
  data: object,
  keys: string[],
  bytes: Uint8Array<ArrayBuffer> = new Uint8Array(png),
) {
  const form = new FormData();
  form.set("payload", JSON.stringify(data));
  for (const key of keys)
    form.append("photo_" + key, new Blob([bytes], { type: "image/png" }), "photo.png");
  return create(form);
}

test("Only Customers can see options, estimate, submit or cancel", async () => {
  for (const token of ["", staff, admin])
    for (const [path, method] of [
      ["/options", "GET"],
      ["/estimate", "POST"],
      ["", "POST"],
      ["/abc/cancel", "PATCH"],
    ] as const)
      assert.equal((await api(root + path, method, undefined, token)).status, token ? 403 : 401);
});
test("Options show active materials and areas only", async () => {
  const data = await ok(api(root + "/options"));
  assert.deepEqual(
    data.categories.map((x: { name: string }) => x.name),
    ["Glass", "Paper"],
  );
  assert.equal(data.areas[0].id, area);
  assert.equal(data.slots.length, 3);
});
test("Phone must come from the saved account", async () => {
  const users = db().collection("user");
  const input = await payload();
  await users.updateOne({ email: record.email }, { $unset: { phone: 1 } });
  try {
    assert.equal((await quote(form())).status, 422);
    assert.equal((await create(input)).status, 422);
  } finally {
    await users.updateOne({ email: record.email }, { $set: { phone: record.phone } });
  }
});
test("Empty, invalid, duplicate and unavailable materials are rejected", async () => {
  const original = form(),
    line = original.items[0]!;
  for (const items of [
    [],
    [line, line],
    [{ ...line, categoryId: "bad" }],
    ...["0", "-1", "NaN", "1.1234", "", 0.1].map((estimatedKg) => [{ ...line, estimatedKg }]),
  ])
    assert.equal((await quote({ ...original, items })).status, 400);
  for (const categoryId of [inactive, newId()])
    assert.equal((await quote({ ...original, items: [{ ...line, categoryId }] })).status, 422);
});
test("Blank address, invalid calendar dates, unknown slots, expired dates and missing areas fail", async () => {
  for (const fields of [
    { address: " " },
    { preferredDate: "2035-02-29" },
    { preferredSlot: "night" },
  ])
    assert.equal((await quote({ ...form(), pickup: { ...form().pickup, ...fields } })).status, 400);
  for (const fields of [{ preferredDate: "2001-01-01" }, { areaId: newId() }])
    assert.equal((await quote({ ...form(), pickup: { ...form().pickup, ...fields } })).status, 422);
});
test("No customer-supplied status, owner, assignment, pricing or actual weight", async () => {
  const input = await payload();
  for (const fields of [
    { requestStatus: "APPROVED" },
    { operatorId: newId() },
    { customerId: newId() },
    { paymentStatus: "PAID" },
    { estimatedFeeMinor: 0 },
  ])
    assert.equal((await create({ ...input, draft: { ...input.draft, ...fields } })).status, 400);
  for (const fields of [{ actualGrams: 500 }, { savedUnitPriceMinor: 0 }])
    assert.equal(
      (
        await create({
          ...input,
          draft: { ...input.draft, items: [{ ...form().items[0], ...fields }] },
        })
      ).status,
      400,
    );
  assert.equal(await records().countDocuments(), 0);
});
test("Round half-poisha per material, add totals and save one request with two items", async () => {
  const input = await payload();
  const summary = await ok(quote(input.draft));
  assert.equal(summary.estimatedFeeMinor, 121 + 1404);
  const response = await create(input);
  assert.equal(response.status, 201);
  const { data } = await response.json();
  const row = await records().findOne({ _id: oid(data.id) });
  assert.ok(row);
  assert.match(row.requestNumber, /^SW-[A-F0-9]{16}$/);
  assert.equal(row.items.length, 2);
  assert.equal(row.items[0].estimatedGrams, 100);
  assert.equal(row.items[1].estimatedGrams, 2005);
  assert.equal(row.items[0].savedUnitPriceMinor, 1205);
  assert.equal(row.items[0].processingStatus, "PENDING");
  assert.equal(row.items[1].actualGrams, undefined);
  assert.equal(row.finalFeeMinor, undefined);
  assert.equal(row.pickup.areaName, "Central");
  assert.equal(row.pickup.preferredSlot, "morning");
  assert.equal(row.customerSnapshot.email, record.email);
  assert.equal(row.customerSnapshot.phone, record.phone);
  assert.equal(row.requestStatus, "REQUESTED");
  assert.equal(row.paymentStatus, "UNPAID");
  assert.equal(row.estimatedFeeMinor, 1525);
  assert.equal(row.operatorId, undefined);
  assert.equal(row.history[0].to, "REQUESTED");
  const overview = await ok(api("/dashboards/admin", "GET", undefined, admin));
  assert.equal(overview.recent[0].requestNumber, row.requestNumber);
  assert.equal(overview.counts.REQUESTED, 1);
  assert.equal(
    (await ok(api(root + "/" + data.id, "GET", undefined, admin))).customerSnapshot.name,
    record.name,
  );
});
test("A stale estimate must be reviewed again. Saved prices and historical images stay intact", async () => {
  const input = await payload();
  await materials().updateOne(
    { _id: oid(paper) },
    { $set: { pricePerKgMinor: 2500, name: "Paper bundles" } },
  );
  assert.equal((await create(input)).status, 409);
  const fresh = await ok(quote(input.draft));
  assert.equal(fresh.estimatedFeeMinor, 1654);
  const first = await records().findOne({});
  assert.equal(first?.items[0].categoryName, "Paper");
  assert.equal(first?.items[0].savedUnitPriceMinor, 1205);
  assert.equal(first?.items[0].imageUrl, "https://example.test/" + paper);
  const saved = await ok(create({ ...input, review: fresh.review }));
  assert.equal(saved.estimatedFeeMinor, 1654);
});
test("Inactive category and inactive area blocked even after review", async () => {
  const input = await payload();
  for (const [collection, id] of [
    [materials(), paper],
    [areas(), area],
  ] as const) {
    await collection.updateOne({ _id: oid(id) }, { $set: { active: false } });
    try {
      assert.equal((await create(input)).status, 422);
    } finally {
      await collection.updateOne({ _id: oid(id) }, { $set: { active: true } });
    }
  }
});
test("Simultaneous retries have one request number, one saved request and no duplicate billing record", async () => {
  const input = await payload();
  const count = await records().countDocuments();
  const results = await Promise.all([ok(create(input)), ok(create(input))]);
  assert.equal(results[0].id, results[1].id);
  assert.equal((await ok(create(input))).repeated, true);
  assert.equal(await records().countDocuments(), count + 1);
  assert.equal((await create({ ...input, review: "0".repeat(64) })).status, 409);
});
test("Authenticated photo belongs to its category. Private identifiers are excluded from the response", async () => {
  const data = await ok(upload(await payload(), [glass]));
  const row = await records().findOne({ _id: oid(data.id) });
  assert.ok(row?.items[1].wasteImage.publicId.startsWith("smart-waste/waste/"));
  assert.equal(row?.items[0].wasteImage, undefined);
  const view = await ok(api(root + "/" + data.id));
  assert.ok(view.items[1].photoUrl);
  assert.equal(view.items[1].wasteImage, undefined);
  assert.equal(view.submissionDigest, undefined);
  assert.equal(view.history[0].actorId, undefined);
});
test("Unknown, duplicate, fake and oversized files fail before upload", async () => {
  const input = await payload(),
    prior = uploads.length;
  assert.equal((await upload(input, [newId()])).status, 400);
  assert.equal((await upload(input, [glass, glass])).status, 400);
  assert.equal((await upload(input, [glass], new Uint8Array(25))).status, 415);
  assert.equal((await upload(input, [glass], new Uint8Array(5242881))).status, 413);
  assert.equal(uploads.length, prior);
});
test("Failure on the second upload removes the first upload and leaves no saved request", async () => {
  const input = await payload();
  const count = await records().countDocuments();
  failAt = uploads.length + 2;
  try {
    assert.equal((await upload(input, [paper, glass])).status, 502);
  } finally {
    failAt = -1;
  }
  assert.equal(await records().countDocuments(), count);
  assert.ok(destroyed.includes(uploads.at(-2)!));
});
test("Request history is private, searchable, filterable and sorted both ways", async () => {
  const saved = await make();
  const url = root + "/" + saved.id;
  assert.equal((await api(url, "GET", undefined, stranger)).status, 404);
  assert.equal((await api(url, "GET", undefined, staff)).status, 404);
  assert.equal((await ok(api(root, "GET", undefined, stranger))).length, 0);
  assert.equal(
    (await ok(api(root + "?search=" + saved.requestNumber.toLowerCase())))[0]._id,
    saved.id,
  );
  assert.equal((await ok(api(root + "?status=CANCELLED"))).length, 0);
  assert.equal((await ok(api(root + "?status=REQUESTED&limit=1&sortOrder=desc")))[0]._id, saved.id);
  assert.notEqual((await ok(api(root + "?limit=1&sortOrder=asc")))[0]._id, saved.id);
  const numbers = await records().distinct("requestNumber");
  assert.equal(numbers.length, await records().countDocuments());
});
for (const state of ["REQUESTED", "APPROVED", "SCHEDULED"]) {
  test(
    "Customer cancellation before collection in " + state + " is atomic and scoped",
    async () => {
      const data = await make();
      const url = root + "/" + data.id + "/cancel";
      await records().updateOne({ _id: oid(data.id) }, { $set: { requestStatus: state } });
      assert.equal((await api(url, "PATCH", {}, stranger)).status, 404);
      const results = await Promise.all([api(url, "PATCH", {}), api(url, "PATCH", {})]);
      assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
      const row = await records().findOne({ _id: oid(data.id) });
      assert.equal(row?.requestStatus, "CANCELLED");
      assert.equal(row?.paymentStatus, "UNPAID");
      assert.equal(row?.history.at(-1).from, state);
    },
  );
}
test("Cancellation after start or at later stages is denied even when called directly", async () => {
  const data = await make();
  const url = root + "/" + data.id;
  for (const fields of [
    { requestStatus: "SCHEDULED", collectionStartedAt: new Date() },
    { requestStatus: "COLLECTED", collectionStartedAt: null },
    { requestStatus: "PAID" },
    { requestStatus: "COMPLETED" },
    { requestStatus: "REJECTED" },
  ]) {
    await records().updateOne({ _id: oid(data.id) }, { $set: fields });
    assert.equal((await ok(api(url))).canCancel, false);
    assert.equal((await api(url + "/cancel", "PATCH", {})).status, 409);
  }
});

test("Assigned Operator contact and recorded quantities appear only in authorized details", async () => {
  const data = await make();
  const operator = await db().collection("user").findOne({ role: "OPERATOR" });
  assert.ok(operator);
  await records().updateOne(
    { _id: oid(data.id) },
    {
      $set: {
        operatorId: operator._id.toHexString(),
        requestStatus: "COMPLETED",
        "pickup.confirmedDate": "2030-01-01",
        "pickup.confirmedSlot": "Morning",
        "items.0.actualGrams": 120,
        "items.0.processingStatus": "PROCESSED",
        "items.0.processing": { recyclableGrams: 100, nonRecyclableGrams: 20, notes: "Internal" },
        finalFeeMinor: 1704,
        collectionNotes: "Collected from reception",
      },
    },
  );
  const url = root + "/" + data.id;
  assert.equal((await api(url, "GET", undefined, stranger)).status, 404);
  for (const actor of [customer, staff, admin]) {
    const view = await ok(api(url, "GET", undefined, actor));
    assert.deepEqual(view.operator, { name: operator.name, phone: operator.phone });
    assert.equal(view.pickup.confirmedDate, "2030-01-01");
    assert.equal(view.pickup.confirmedSlot, "Morning");
    assert.equal(view.items[0].actualGrams, 120);
    assert.equal(view.items[0].estimatedGrams, 100);
    assert.deepEqual(view.items[0].processing, { recyclableGrams: 100, nonRecyclableGrams: 20 });
    assert.equal(view.collectionNotes, "Collected from reception");
    assert.equal(view.finalFeeMinor, 1704);
    assert.equal(view.canCancel, false);
  }
});
