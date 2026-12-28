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

// Step 24 uses the same isolated server, real login sessions and submitted pickups.
const queue = "/admin/requests";
const getAs = (path: string, token = admin) => api(path, "GET", undefined, token);
const reviewAs = (id: string, body: object, token = admin) =>
  api(queue + "/" + id + "/decision", "PATCH", body, token);
const approve = (operatorId: string) => ({ action: "approve", operatorId, version: 0 });
const reassign = (operatorId: string, version = 1) => ({ action: "reassign", operatorId, version });
const reject = { action: "reject", reason: "  Outside service zone  ", version: 0 };
const stop = { action: "cancel", version: 0 };
const firstOperator = async () => String((await ok(getAs("/me", staff))).id);
async function newOperator(active = true) {
  const data = draft();
  const created = await auth("sign-up/email", data);
  assert.equal(created.status, 200);
  const id = String((await created.json()).user.id);
  await db()
    .collection("user")
    .updateOne({ _id: oid(id) }, { $set: { role: "OPERATOR", isActive: active } });
  return { id, token: active ? await login(data) : "" };
}
const inbox = (token: string) => ok(getAs("/notifications?limit=100", token));
const notifications = () => db().collection("notifications");
test("Only Admins can list, inspect, select Operators or decide", async () => {
  const { id } = await make();
  for (const token of ["", customer, staff]) {
    for (const url of [queue, queue + "/" + id, queue + "/operators"])
      assert.equal((await getAs(url, token)).status, token ? 403 : 401);
    assert.equal((await reviewAs(id, reject, token)).status, token ? 403 : 401);
  }
  assert.equal((await reviewAs(newId(), stop)).status, 404);
  assert.equal((await reviewAs("bad", stop)).status, 404);
  assert.equal((await getAs(queue + "/" + id)).status, 200);
});
test("Admin number and literal Customer search, payment, status, ordering and pagination", async () => {
  const { id, requestNumber } = await make();
  await records().updateOne(
    { _id: oid(id) },
    { $set: { "customerSnapshot.name": "A. Test [Home]", paymentStatus: "FAILED" } },
  );
  for (const search of [requestNumber.toLowerCase(), "test [home]"]) {
    const results = await ok(
      getAs(queue + "?search=" + encodeURIComponent(search) + "&payment=FAILED&status=REQUESTED"),
    );
    assert.equal(results.length, 1);
    assert.equal(results[0]._id, id);
    assert.equal(results[0].customerSnapshot.name, "A. Test [Home]");
  }
  for (const filter of ["status=APPROVED", "payment=PAID"])
    assert.equal((await ok(getAs(queue + "?search=" + requestNumber + "&" + filter))).length, 0);
  for (const filter of ["status=UNKNOWN", "payment=CANCELLED", "limit=0"])
    assert.equal((await getAs(queue + "?" + filter)).status, 400);
  const page = await (await getAs(queue + "?limit=1&sortOrder=desc")).json();
  assert.equal(page.data[0]._id, id);
  assert.ok(page.meta.totalPages > 1);
  for (const filter of ["page=2", "sortOrder=asc"])
    assert.notEqual((await ok(getAs(queue + "?limit=1&" + filter)))[0]._id, id);
  assert.equal((await ok(api(root + "?search=Home"))).length, 0);
});
test("New request notification is durable and retries do not produce duplicates", async () => {
  const input = await payload();
  const { id } = await ok(create(input));
  await ok(create(input));
  const adminId = (await ok(getAs("/me"))).id;
  assert.equal(await notifications().countDocuments({ requestId: oid(id), userId: adminId }), 1);
  assert.equal((await inbox(admin)).items[0].requestId, id);
});
test("Inactive, missing and non-Operator accounts are unavailable for approval", async () => {
  const { id } = await make();
  const inactive = await newOperator(false);
  const options = await ok(getAs(queue + "/operators"));
  assert.ok(options.some((o: { id: string }) => o.id === undefined) === false);
  const first = await firstOperator();
  assert.equal(options.find((o: { id: string }) => o.id === first).id, first);
  for (const invalid of [inactive.id, newId(), (await ok(api("/me"))).id]) {
    assert.ok(!options.some((o: { id: string }) => o.id === invalid));
    assert.equal((await reviewAs(id, approve(invalid))).status, 422);
  }
  assert.equal((await reviewAs(id, { ...approve(first), requestStatus: "APPROVED" })).status, 400);
  assert.equal((await reviewAs(id, { action: "approve", version: 0 })).status, 400);
  assert.equal((await reviewAs(id, reassign(first, 0))).status, 409);
  assert.equal((await ok(api(root + "/" + id))).requestStatus, "REQUESTED");
});
test("Step 23 record approval saves active assignment, audit and two recipient notifications", async () => {
  const { id } = await make();
  const op = await firstOperator();
  await records().updateOne({ _id: oid(id) }, { $unset: { decisionVersion: 1 } });
  const initial = await ok(getAs(queue + "/" + id));
  assert.equal(initial.decisionVersion, 0);
  assert.equal(initial.customerSnapshot.email, record.email);
  assert.deepEqual(await ok(reviewAs(id, approve(op))), { requestStatus: "APPROVED", version: 1 });
  const row = await records().findOne({ _id: oid(id) });
  assert.equal(row?.operatorId, op);
  assert.equal(row?.approvedBy, (await ok(getAs("/me"))).id);
  assert.equal(row?.paymentStatus, "UNPAID");
  assert.ok(row?.approvedAt);
  assert.ok(row?.assignedAt);
  assert.equal(row?.history.at(-1).newOperatorId, op);
  for (const token of [staff, customer]) {
    const view = await ok(getAs(root + "/" + id, token));
    assert.equal(view.requestStatus, "APPROVED");
    assert.equal(view.operator.phone, record.phone);
    assert.equal(view.operatorId, undefined);
    assert.equal(view.decisionVersion, undefined);
    assert.equal(view.history.at(-1).newOperatorId, undefined);
    assert.equal((await inbox(token)).items[0].requestId, id);
  }
  assert.equal((await reviewAs(id, { ...approve(op), version: 1 })).status, 409);
});
test("Notification listing and read acknowledgements are recipient-scoped", async () => {
  const { id } = await make();
  await ok(reviewAs(id, reject));
  const before = await inbox(customer);
  const item = before.items[0];
  const path = "/notifications/" + item._id + "/read";
  assert.equal((await getAs("/notifications", "")).status, 401);
  assert.equal((await getAs("/notifications?userId=" + newId(), stranger)).status, 400);
  assert.equal((await inbox(stranger)).items.length, 0);
  assert.equal((await api(path, "PATCH", {}, stranger)).status, 404);
  for (let i = 0; i < 2; i++) await ok(api(path, "PATCH", {}));
  const after = await inbox(customer);
  assert.equal(after.unread, before.unread - 1);
  assert.ok(after.items[0].readAt);
  assert.equal(after.items[0].userId, undefined);
});
test("Reason required, trimmed, saved and displayed to the Customer on rejection", async () => {
  const { id } = await make();
  for (const reason of [" ", "x".repeat(601), undefined])
    assert.equal((await reviewAs(id, { ...reject, reason })).status, 400);
  await ok(reviewAs(id, reject));
  const view = await ok(api(root + "/" + id));
  assert.equal(view.rejectionReason, reject.reason.trim());
  assert.equal(view.requestStatus, "REJECTED");
  assert.equal(view.history.at(-1).to, "REJECTED");
  assert.match((await inbox(customer)).items[0].message, /Outside service zone/);
  assert.equal((await reviewAs(id, { ...stop, version: 1 })).status, 409);
});
for (const state of ["APPROVED", "SCHEDULED"])
  test("Reassignment transfers access and preserves history in " + state, async () => {
    const { id, requestNumber } = await make();
    const first = await firstOperator();
    const next = await newOperator();
    await ok(reviewAs(id, approve(first)));
    if (state === "SCHEDULED")
      await records().updateOne(
        { _id: oid(id) },
        { $set: { requestStatus: state, "pickup.confirmedSlot": "Morning" } },
      );
    assert.equal((await reviewAs(id, reassign(first))).status, 422);
    assert.equal((await reviewAs(id, reassign((await newOperator(false)).id))).status, 422);
    assert.equal((await reviewAs(id, reassign(next.id, 0))).status, 409);
    await ok(reviewAs(id, reassign(next.id)));
    assert.equal((await getAs(root + "/" + id, staff)).status, 404);
    assert.equal((await ok(getAs(root + "?search=" + requestNumber, staff))).length, 0);
    const view = await ok(getAs(root + "/" + id, next.token));
    assert.equal(view.requestStatus, state);
    if (state === "SCHEDULED") assert.equal(view.pickup.confirmedSlot, "Morning");
    assert.equal((await inbox(next.token)).items[0].requestId, id);
    assert.match((await inbox(staff)).items[0].message, /reassigned/);
    const row = await records().findOne({ _id: oid(id) });
    assert.equal(row?.history.at(-1).previousOperatorId, first);
    assert.equal(row?.history.at(-1).newOperatorId, next.id);
    assert.equal((await reviewAs(id, { ...stop, version: 1 })).status, 409);
  });
for (const decision of [stop, reject])
  test(
    "Admin " + decision.action + " before collection closes scheduled work and alerts both users",
    async () => {
      const { id } = await make();
      await ok(reviewAs(id, approve(await firstOperator())));
      await records().updateOne({ _id: oid(id) }, { $set: { requestStatus: "SCHEDULED" } });
      await ok(reviewAs(id, { ...decision, version: 1 }));
      const view = await ok(api(root + "/" + id));
      assert.equal(view.requestStatus, decision.action === "cancel" ? "CANCELLED" : "REJECTED");
      assert.equal(view.paymentStatus, "UNPAID");
      assert.equal(view.canCancel, false);
      assert.equal((await getAs(root + "/" + id, staff)).status, 404);
      for (const user of [customer, staff])
        assert.equal((await inbox(user)).items[0].requestId, id);
    },
  );
test("Customer cancellation after approval removes live assignment and alerts Admin and Operator", async () => {
  const { id } = await make();
  await ok(reviewAs(id, approve(await firstOperator())));
  await ok(api(root + "/" + id + "/cancel", "PATCH", {}));
  assert.equal((await getAs(root + "/" + id, staff)).status, 404);
  for (const token of [staff, admin])
    assert.match((await inbox(token)).items[0].message, /Customer cancelled/);
});
test("Collection start, later states and payment activity prevent all review mutations", async () => {
  const { id } = await make();
  const first = await firstOperator();
  for (const fields of [
    { collectionStartedAt: new Date() },
    { collectedAt: new Date() },
    { requestStatus: "COLLECTED" },
    { requestStatus: "COMPLETED" },
    { paymentStatus: "PAID" },
  ]) {
    await records().updateOne(
      { _id: oid(id) },
      {
        $set: {
          requestStatus: "SCHEDULED",
          operatorId: first,
          collectionStartedAt: null,
          collectedAt: null,
          paymentStatus: "UNPAID",
          ...fields,
        },
      },
    );
    assert.equal((await ok(getAs(queue + "/" + id))).canReview, false);
    for (const decision of [stop, reject, reassign(newId(), 0), approve(first)])
      assert.equal((await reviewAs(id, decision)).status, 409);
  }
});
test("No request deletion route exists, including for collected or paid pickups", async () => {
  for (const fields of [{ collectedAt: new Date() }, { paymentStatus: "PAID" }]) {
    const { id } = await make();
    await records().updateOne({ _id: oid(id) }, { $set: fields });
    for (const url of [root, queue])
      assert.equal((await api(url + "/" + id, "DELETE", undefined, admin)).status, 404);
    assert.ok(await records().findOne({ _id: oid(id) }));
  }
});
test("Conflicting reviews commit just one history entry and matching notices", async () => {
  const { id } = await make();
  const first = await firstOperator();
  const results = await Promise.all([reviewAs(id, approve(first)), reviewAs(id, reject)]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  const row = await records().findOne({ _id: oid(id) });
  assert.equal(row?.history.length, 2);
  assert.equal(row?.decisionVersion, 1);
  assert.equal(
    await notifications().countDocuments({ requestId: oid(id) }),
    row?.requestStatus === "APPROVED" ? 3 : 2,
  );
});
test("A notification write failure rolls back approval and the Operator change", async () => {
  const { id } = await make();
  const first = await firstOperator();
  const { Notification } = await import("../src/app/modules/notifications/notification.service.js");
  const fail = mock.method(Notification, "insertMany", async () => {
    throw new Error("Test notification failure");
  });
  const user = () =>
    db()
      .collection("user")
      .findOne({ _id: oid(first) });
  const previous = (await user())?.assignmentRevision;
  try {
    assert.equal((await reviewAs(id, approve(first))).status, 500);
  } finally {
    fail.mock.restore();
  }
  assert.equal((await ok(api(root + "/" + id))).requestStatus, "REQUESTED");
  assert.equal((await user())?.assignmentRevision, previous);
});

// Step 25 exercises the Operator endpoints with the same real sessions and replica set.
const assignments = "/operator/requests";
const visit = (version = 1) => ({
  version,
  confirmedDate: new Date(Date.now() + 6 * 86400000).toISOString().slice(0, 10),
  confirmedSlot: "afternoon",
});
const scheduleAs = (id: string, body: object = visit(), token = staff) =>
  api(assignments + "/" + id + "/schedule", "PATCH", body, token);
const assignedView = (id: string, token = staff) => ok(getAs(assignments + "/" + id, token));
async function approvedPickup(owner?: string) {
  const data = await make();
  await ok(reviewAs(data.id, approve(owner ?? (await firstOperator()))));
  return data;
}
test("Operator list, details and schedule deny guests, Customers and Admins", async () => {
  const { id } = await approvedPickup();
  for (const token of ["", customer, admin]) {
    const code = token ? 403 : 401;
    assert.equal((await getAs(assignments, token)).status, code);
    assert.equal((await getAs(assignments + "/" + id, token)).status, code);
    assert.equal((await scheduleAs(id, visit(), token)).status, code);
  }
  for (const key of ["invalid", newId()]) {
    assert.equal((await getAs(assignments + "/" + key, staff)).status, 404);
    assert.equal((await scheduleAs(key)).status, 404);
  }
  for (const token of [admin, customer])
    assert.equal((await ok(getAs(root + "/" + id, token))).scheduleOptions, undefined);
});
test("Assignment scope applies to empty results, filters, counts, reads and writes", async () => {
  const other = await newOperator();
  const { id, requestNumber } = await approvedPickup();
  const empty = await (await getAs(assignments + "?search=" + requestNumber, other.token)).json();
  assert.deepEqual(empty.data, []);
  assert.equal(empty.meta.total, 0);
  assert.equal((await ok(getAs("/dashboards/operator", other.token))).total, 0);
  assert.equal((await getAs(assignments + "/" + id, other.token)).status, 404);
  assert.equal((await scheduleAs(id, visit(), other.token)).status, 404);
  assert.equal(
    (await getAs(assignments + "?operatorId=" + (await firstOperator()), other.token)).status,
    400,
  );
  assert.equal((await assignedView(id)).requestStatus, "APPROVED");
});
test("Directory includes only operational list fields with separate weights and contact details on opening", async () => {
  const { id, requestNumber } = await approvedPickup();
  await records().updateOne({ _id: oid(id) }, { $set: { "pickup.instructions": "Side entrance" } });
  const list = await ok(getAs(assignments + "?search=" + requestNumber, staff));
  assert.equal(list.length, 1);
  const line = list[0];
  assert.equal(line.customerSnapshot.name, record.name);
  assert.equal(line.customerSnapshot.phone, undefined);
  assert.equal(line.customerSnapshot.email, undefined);
  assert.equal(line.pickup.address, "12 Lake Road");
  assert.ok(line.pickup.preferredDate);
  assert.equal(line.requestStatus, "APPROVED");
  assert.deepEqual(
    line.items.map((x: { estimatedGrams: number }) => x.estimatedGrams),
    [100, 2005],
  );
  assert.equal(line.items[1].categoryName, "Glass");
  assert.equal(line.items[0].wasteImage, undefined);
  const detail = await assignedView(id);
  assert.equal(detail.customerSnapshot.phone, record.phone);
  assert.equal(detail.customerSnapshot.email, undefined);
  assert.equal(detail.pickup.instructions, "Side entrance");
  assert.equal(detail.pickup.preferredSlot, "morning");
  assert.equal(detail.scheduleOptions.version, 1);
  assert.equal(detail.scheduleOptions.slots.length, 3);
});
test("Search by name, area, material, number or address. Filter, sort and paginate inside one assignment scope", async () => {
  const owner = await newOperator();
  const first = await approvedPickup(owner.id);
  const second = await approvedPickup(owner.id);
  const query = (suffix: string) => ok(getAs(assignments + "?" + suffix, owner.token));
  for (const keyword of ["morgan", "central", "GLASS", "Lake Road"]) {
    const result = await query("search=" + encodeURIComponent(keyword) + "&status=APPROVED");
    assert.equal(result.length, 2);
  }
  assert.equal((await query("search=" + first.requestNumber))[0]._id, first.id);
  assert.equal((await query("search=.*")).length, 0);
  assert.equal((await query("status=SCHEDULED")).length, 0);
  assert.equal((await query("limit=1&sortOrder=asc"))[0]._id, first.id);
  assert.equal((await query("limit=1&sortOrder=desc"))[0]._id, second.id);
  assert.equal((await query("limit=1&page=2"))[0]._id, first.id);
  assert.equal((await getAs(assignments + "?status=BOGUS", owner.token)).status, 400);
});
test("Strict schedule payload rejects invented slots, invalid days, overrides and missing versions", async () => {
  const { id } = await approvedPickup();
  for (const extra of [
    { confirmedDate: "2030-02-29" },
    { confirmedDate: "" },
    { confirmedSlot: "night" },
    { version: -1 },
    { version: undefined },
    { version: "1" },
    { operatorId: newId() },
    { finalFeeMinor: 0 },
    { requestStatus: "COLLECTED" },
    { paymentStatus: "PAID" },
    { preferredDate: visit().confirmedDate },
  ]) {
    assert.equal((await scheduleAs(id, { ...visit(), ...extra })).status, 400);
  }
  assert.equal((await scheduleAs(id, { ...visit(), confirmedDate: "2001-01-01" })).status, 422);
  assert.equal((await assignedView(id)).requestStatus, "APPROVED");
});
test("Dhaka boundaries use the local day and exclude slots at their start time", async () => {
  const { futureSlot, localClock } = await import(
    "../src/app/modules/requests/request.validation.js"
  );
  const midnight = new Date("2027-01-01T18:00:00.000Z");
  assert.deepEqual(localClock(midnight), { today: "2027-01-02", hour: 0 });
  assert.throws(() => futureSlot("2027-01-01", "evening", midnight));
  for (const [slot, hour] of [
    ["morning", 2],
    ["afternoon", 6],
    ["evening", 10],
  ] as const) {
    const instant = Date.UTC(2027, 0, 2, hour);
    assert.ok(futureSlot("2027-01-02", slot, new Date(instant - 1)));
    assert.throws(() => futureSlot("2027-01-02", slot, new Date(instant)));
  }
});
test("Schedule preserves preference, price, payment and history and notifies only the Customer", async () => {
  const { id } = await approvedPickup();
  const body = visit();
  const before = await records().findOne({ _id: oid(id) });
  const result = await ok(scheduleAs(id, body));
  assert.equal(result.requestStatus, "SCHEDULED");
  assert.match(result.confirmedSlot, /Afternoon/);
  const saved = await records().findOne({ _id: oid(id) });
  assert.equal(saved?.pickup.preferredDate, before?.pickup.preferredDate);
  assert.equal(saved?.pickup.preferredSlot, "morning");
  assert.equal(saved?.pickup.confirmedSlotId, "afternoon");
  assert.equal(saved?.pickup.confirmedDate, body.confirmedDate);
  assert.deepEqual(saved?.items, before?.items);
  assert.equal(saved?.estimatedFeeMinor, before?.estimatedFeeMinor);
  assert.equal(saved?.paymentStatus, "UNPAID");
  assert.equal(saved?.scheduledBy, await firstOperator());
  assert.ok(saved?.scheduledAt instanceof Date);
  assert.equal(saved?.decisionVersion, 2);
  assert.equal(saved?.history.at(-1).from, "APPROVED");
  assert.equal(saved?.history.at(-1).to, "SCHEDULED");
  for (const token of [staff, admin, customer]) {
    const detail = await ok(getAs(root + "/" + id, token));
    assert.equal(detail.pickup.confirmedDate, body.confirmedDate);
    assert.equal(detail.pickup.confirmedSlot, result.confirmedSlot);
    assert.equal(detail.scheduleOptions, undefined);
  }
  const notices = await notifications()
    .find({ requestId: oid(id), eventKey: /scheduled-/ })
    .toArray();
  assert.equal(notices.length, 1);
  assert.equal(notices[0]?.userId, before?.customerId);
  const notice = (await inbox(customer)).items[0];
  assert.equal(notice.requestId, id);
  assert.ok(notice.message.includes(body.confirmedDate));
  assert.ok(notice.message.includes(result.confirmedSlot));
  assert.equal((await reviewAs(id, { ...stop, version: 1 })).status, 409);
});
test("Pending and scheduled counts reflect this Operator only", async () => {
  const member = await newOperator();
  const { id } = await approvedPickup(member.id);
  const overview = () => ok(getAs("/dashboards/operator", member.token));
  const before = await overview();
  assert.deepEqual(before.counts, { APPROVED: 1 });
  await ok(scheduleAs(id, visit(), member.token));
  const after = await overview();
  assert.equal(after.total, 1);
  assert.deepEqual(after.counts, { SCHEDULED: 1 });
  const rows = await ok(getAs(assignments + "?status=SCHEDULED", member.token));
  assert.equal(rows[0].pickup.confirmedDate, visit().confirmedDate);
});
test("Two simultaneous schedule attempts commit one transition and one notice", async () => {
  const { id } = await approvedPickup();
  const attempts = await Promise.all([
    scheduleAs(id),
    scheduleAs(id, { ...visit(), confirmedSlot: "evening" }),
  ]);
  assert.deepEqual(attempts.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await scheduleAs(id, visit(2))).status, 409);
  assert.equal(
    await notifications().countDocuments({ requestId: oid(id), eventKey: /scheduled-/ }),
    1,
  );
  assert.equal(
    (await assignedView(id)).history.filter((e: { to: string }) => e.to === "SCHEDULED").length,
    1,
  );
});
test("Reassignment removes access, including stale forms after a round trip, and preserves a confirmed time", async () => {
  const { id } = await approvedPickup();
  const other = await newOperator();
  await ok(reviewAs(id, reassign(other.id)));
  assert.equal((await scheduleAs(id)).status, 404);
  await ok(reviewAs(id, reassign(await firstOperator(), 2)));
  assert.equal((await scheduleAs(id)).status, 409);
  await ok(scheduleAs(id, visit(3)));
  await ok(reviewAs(id, reassign(other.id, 4)));
  const view = await assignedView(id, other.token);
  assert.equal(view.pickup.confirmedDate, visit().confirmedDate);
  assert.equal(view.scheduleOptions, undefined);
  assert.equal((await scheduleAs(id, visit(5), other.token)).status, 409);
  assert.equal((await getAs(assignments + "/" + id, staff)).status, 404);
});
test("Cancellation and rejection invalidate open scheduling forms", async () => {
  for (const action of ["customer", "cancel", "reject"]) {
    const { id } = await approvedPickup();
    if (action === "customer") await ok(api(root + "/" + id + "/cancel", "PATCH", {}));
    else await ok(reviewAs(id, { ...(action === "cancel" ? stop : reject), version: 1 }));
    assert.equal((await scheduleAs(id)).status, 404);
    assert.equal(
      await notifications().countDocuments({ requestId: oid(id), eventKey: /scheduled-/ }),
      0,
    );
  }
});
test("Collection start, payment activity and later states block scheduling even on direct calls", async () => {
  const { id } = await approvedPickup();
  for (const extra of [
    { collectionStartedAt: new Date() },
    { collectedAt: new Date() },
    { paymentStatus: "PAID" },
    { requestStatus: "REQUESTED" },
    { requestStatus: "COLLECTED" },
    { requestStatus: "AWAITING_PAYMENT" },
    { requestStatus: "COMPLETED" },
  ]) {
    await records().updateOne(
      { _id: oid(id) },
      {
        $set: {
          requestStatus: "APPROVED",
          paymentStatus: "UNPAID",
          collectionStartedAt: null,
          collectedAt: null,
          ...extra,
        },
      },
    );
    assert.equal((await assignedView(id)).scheduleOptions, undefined);
    assert.equal((await scheduleAs(id)).status, 409);
  }
});
test("Notification failure rolls back schedule, history and decision version", async () => {
  const { id } = await approvedPickup();
  const { Notification } = await import("../src/app/modules/notifications/notification.service.js");
  const fail = mock.method(Notification, "insertMany", async () => {
    throw new Error("Simulated notification failure");
  });
  try {
    assert.equal((await scheduleAs(id)).status, 500);
  } finally {
    fail.mock.restore();
  }
  const view = await assignedView(id);
  assert.equal(view.requestStatus, "APPROVED");
  assert.equal(view.scheduleOptions.version, 1);
  assert.equal(view.pickup.confirmedDate, undefined);
  assert.equal(view.history.length, 2);
});

// Step 26 uses scheduled pickups from the normal Customer and Admin APIs.
const collect = (id: string, body: object, token = staff) =>
  api(assignments + "/" + id + "/collection", "PATCH", body, token);
const start = {
  action: "start",
  version: 2,
  items: [
    { categoryId: paper, actualKg: "1" },
    { categoryId: glass, actualKg: "2" },
  ],
};
const confirmFee = { action: "confirm", version: 4 };
const weights = (first = "1.505", second = "2.005") => ({
  action: "record",
  version: 3,
  items: [
    { categoryId: glass, actualKg: second },
    { categoryId: paper, actualKg: first },
  ],
});
const withProof = (
  body: object = weights(),
  bytes: Uint8Array<ArrayBuffer> = new Uint8Array(png),
) => {
  const data = new FormData();
  data.append("payload", JSON.stringify(body));
  data.append("image", new Blob([bytes], { type: "image/png" }), "proof.png");
  return data;
};
async function scheduledPickup() {
  const { id } = await approvedPickup();
  await ok(scheduleAs(id));
  return String(id);
}
async function startedPickup() {
  const id = await scheduledPickup();
  await ok(collect(id, start));
  return id;
}
const customerView = (id: string) => ok(api(root + "/" + id));
const stored = (id: string) => records().findOne({ _id: oid(id) });
const alertCount = (id: string, action: string) =>
  notifications().countDocuments({ requestId: oid(id), eventKey: id + ":collection-" + action });

test("Collection commands require a signed-in assigned Operator at every stage", async () => {
  const id = await scheduledPickup();
  const other = await newOperator();
  for (const body of [start, weights(), confirmFee]) {
    for (const token of ["", customer, admin, other.token]) {
      const response = await collect(id, body, token);
      assert.equal(response.status, !token ? 401 : token === other.token ? 404 : 403);
    }
    assert.equal((await customerView(id)).collectionOptions, undefined);
    assert.equal((await ok(getAs(queue + "/" + id))).collectionOptions, undefined);
    await ok(collect(id, body));
  }
  assert.equal((await collect("bad", start)).status, 404);
  assert.equal((await collect(newId(), start)).status, 404);
});
test("Start requires an unpaid scheduled pickup and current assignment version", async () => {
  const { id } = await approvedPickup();
  assert.equal((await collect(id, { ...start, version: 1 })).status, 409);
  await ok(scheduleAs(id));
  assert.equal((await collect(id, { ...weights(), version: 2 })).status, 409);
  assert.equal((await collect(id, { ...confirmFee, version: 2 })).status, 409);
  const other = await newOperator();
  await ok(reviewAs(id, reassign(other.id, 2)));
  assert.equal((await collect(id, start)).status, 404);
  await ok(reviewAs(id, reassign(await firstOperator(), 3)));
  assert.equal((await collect(id, start)).status, 409);
  await records().updateOne({ _id: oid(id) }, { $set: { paymentStatus: "PENDING" } });
  assert.equal((await collect(id, { ...start, version: 4 })).status, 409);
  assert.equal((await assignedView(id)).collectionOptions, undefined);
});
test("Start preserves SCHEDULED and locks cancellation, rejection and reassignment", async () => {
  const id = await scheduledPickup();
  assert.deepEqual((await assignedView(id)).collectionOptions, { action: "start", version: 2 });
  assert.equal((await customerView(id)).canCancel, true);
  await ok(collect(id, start));
  const row = await stored(id);
  assert.equal(row?.requestStatus, "SCHEDULED");
  assert.ok(row?.collectionStartedAt instanceof Date);
  assert.equal(row?.collectionStartedBy, await firstOperator());
  assert.equal(row?.collectedAt, undefined);
  assert.equal(row?.history.at(-1).event, "Collection started");
  assert.equal((await customerView(id)).canCancel, false);
  assert.equal((await ok(getAs(queue + "/" + id))).canReview, false);
  assert.equal((await api(root + "/" + id + "/cancel", "PATCH", {})).status, 409);
  for (const command of [stop, reject, reassign((await newOperator()).id)])
    assert.equal((await reviewAs(id, { ...command, version: 3 })).status, 409);
  assert.equal((await collect(id, { ...start, version: 3 })).status, 409);
  assert.deepEqual((await assignedView(id)).collectionOptions, { action: "record", version: 3 });
});
test("Concurrent Customer cancellation and collection start cannot both succeed", async () => {
  const id = await scheduledPickup();
  const results = await Promise.all([
    collect(id, start),
    api(root + "/" + id + "/cancel", "PATCH", {}),
  ]);
  const row = await stored(id);
  assert.equal(results.filter((r) => r.ok).length, 1);
  assert.equal(row?.requestStatus, row?.collectionStartedAt ? "SCHEDULED" : "CANCELLED");
  assert.equal(!!row?.collectionStartedAt, results[0].ok);
  assert.ok(results.every((r) => r.ok || r.status === 404 || r.status === 409));
});
test("All requested categories must be measured exactly once, with unambiguous kg values", async () => {
  const id = await startedPickup();
  const { items } = weights();
  for (const invalid of [
    [],
    items.slice(1),
    [items[0], items[0]],
    [items[0], { ...items[1], categoryId: newId() }],
    [...items, items[1]],
  ]) {
    assert.ok([400, 422].includes((await collect(id, { ...weights(), items: invalid })).status));
  }
  for (const actualKg of [
    undefined,
    null,
    0,
    1.5,
    true,
    "",
    "-1",
    "1,5",
    "1.0001",
    "1e2",
    "NaN",
    "100000",
    ".",
  ]) {
    assert.equal(
      (await collect(id, { ...weights(), items: [items[0], { ...items[1], actualKg }] })).status,
      400,
    );
  }
  assert.equal((await collect(id, weights("0", "0.000"))).status, 422);
  assert.equal((await collect(id, { ...weights(), notes: "x".repeat(601) })).status, 400);
  assert.equal((await stored(id))?.collectedAt, undefined);
});
test("Clients cannot choose prices, amounts, timestamps, owner, payment or processing state", async () => {
  const id = await startedPickup();
  for (const field of [
    "finalFeeMinor",
    "collectedAt",
    "operatorId",
    "requestStatus",
    "paymentStatus",
    "collectionProof",
    "customerId",
  ]) {
    assert.equal((await collect(id, { ...weights(), [field]: 0 })).status, 400);
  }
  for (const field of [
    "savedUnitPriceMinor",
    "actualGrams",
    "finalLineMinor",
    "processingStatus",
  ]) {
    const { items } = weights();
    assert.equal(
      (await collect(id, { ...weights(), items: [items[0], { ...items[1], [field]: 1 }] })).status,
      400,
    );
  }
  assert.equal((await collect(id, { ...weights(), version: undefined })).status, 400);
  assert.equal((await collect(id, { ...weights(), version: 2 })).status, 409);
  assert.equal((await collect(id, { ...confirmFee, version: 3 })).status, 409);
  assert.equal((await stored(id))?.finalFeeMinor, undefined);
});
test("Historical pricing survives a catalog edit and produces exact rounded totals in original category order", async () => {
  const id = await startedPickup();
  const before = await stored(id);
  const old = await materials().findOne({ _id: oid(paper) });
  await materials().updateOne(
    { _id: oid(paper) },
    { $set: { pricePerKgMinor: 999999, active: false } },
  );
  try {
    const saved = await ok(collect(id, { ...weights(), notes: "  Dry and sorted  " }));
    const row = await stored(id);
    assert.equal(saved.requestStatus, "COLLECTED");
    const rate = before?.items[0].savedUnitPriceMinor;
    const first = Math.floor((rate * 1505 + 500) / 1000);
    assert.equal(row?.items[0].savedUnitPriceMinor, rate);
    assert.equal(row?.items[0].estimatedGrams, 100);
    assert.equal(row?.items[0].actualGrams, 1505);
    assert.equal(row?.items[0].finalLineMinor, first);
    assert.equal(row?.items[1].actualGrams, 2005);
    assert.equal(row?.items[1].finalLineMinor, 1404);
    assert.equal(row?.finalFeeMinor, first + 1404);
    assert.equal(saved.finalFeeMinor, row?.finalFeeMinor);
    assert.equal(row?.estimatedFeeMinor, before?.estimatedFeeMinor);
    assert.equal(row?.paymentStatus, "UNPAID");
    assert.equal(row?.items[0].processingStatus, "PENDING");
    assert.ok(row?.collectedAt instanceof Date && row.collectedAt >= row.collectionStartedAt);
    assert.equal(row?.collectedBy, await firstOperator());
    assert.equal(row?.collectionProof, undefined);
    const detail = await customerView(id);
    assert.equal(detail.items[1].actualGrams, 2005);
    assert.equal(detail.collectionNotes, "Dry and sorted");
    assert.equal(detail.finalFeeMinor, first + 1404);
    assert.equal(detail.history.at(-1).to, "COLLECTED");
    assert.equal((await api(root + "/" + id, "GET", undefined, stranger)).status, 404);
    assert.deepEqual((await assignedView(id)).collectionOptions, confirmFee);
  } finally {
    await materials().updateOne(
      { _id: oid(paper) },
      { $set: { pricePerKgMinor: old?.pricePerKgMinor, active: true } },
    );
  }
});
test("A missing material can have a measured zero and optional notes and proof can be omitted", async () => {
  const id = await startedPickup();
  await ok(collect(id, weights("0", "2")));
  const row = await stored(id);
  assert.equal(row?.items[0].actualGrams, 0);
  assert.equal(row?.items[0].finalLineMinor, 0);
  assert.equal(row?.finalFeeMinor, 1400);
  assert.equal(row?.collectionNotes, undefined);
  assert.equal(row?.collectionProof, undefined);
});
test("No charge never implies paid and missing historical prices block collection", async () => {
  const id = await startedPickup();
  await records().updateOne({ _id: oid(id) }, { $unset: { "items.1.savedUnitPriceMinor": 1 } });
  assert.equal((await collect(id, weights())).status, 409);
  await records().updateOne({ _id: oid(id) }, { $set: { "items.1.savedUnitPriceMinor": 0 } });
  assert.equal((await collect(id, weights("0", "1"))).status, 422);
  assert.equal((await collect(id, confirmFee)).status, 409);
  const row = await stored(id);
  assert.equal(row?.finalFeeMinor, undefined);
  assert.equal(row?.paymentStatus, "UNPAID");
});
test("Proof uses authenticated storage, scoped signed links and no raw provider metadata", async () => {
  const id = await startedPickup();
  const n = uploads.length;
  const other = await newOperator();
  assert.equal((await collect(id, withProof(), other.token)).status, 404);
  assert.equal(uploads.length, n);
  await ok(collect(id, withProof()));
  const row = await stored(id);
  assert.match(row?.collectionProof.publicId, /^smart-waste\/collection-proofs\//);
  assert.equal(row?.collectionProof.format, "png");
  for (const detail of [
    await assignedView(id),
    await customerView(id),
    await ok(getAs(queue + "/" + id)),
  ]) {
    assert.ok(detail.proofUrl.includes("signature="));
    assert.equal(detail.collectionProof, undefined);
  }
  assert.equal((await getAs(assignments + "/" + id, other.token)).status, 404);
  assert.equal((await api(root + "/" + id, "GET", undefined, stranger)).status, 404);
});
test("Invalid, oversized, duplicate and misplaced proof files fail before storage", async () => {
  const id = await startedPickup(),
    prior = uploads.length;
  assert.equal((await collect(id, withProof(weights(), new Uint8Array(32)))).status, 415);
  assert.equal((await collect(id, withProof(weights(), new Uint8Array(5242881)))).status, 413);
  const duplicate = withProof();
  duplicate.append("image", new Blob([new Uint8Array(png)], { type: "image/png" }), "x.png");
  assert.equal((await collect(id, duplicate)).status, 400);
  assert.equal((await collect(id, withProof(start))).status, 400);
  assert.equal((await collect(id, withProof(weights("0", "0")))).status, 422);
  assert.equal(uploads.length, prior);
});
test("Upload failure allows retry without persisting a collection or notice", async () => {
  const id = await startedPickup();
  failAt = uploads.length + 1;
  try {
    assert.equal((await collect(id, withProof())).status, 502);
  } finally {
    failAt = -1;
  }
  assert.equal((await stored(id))?.collectedAt, undefined);
  assert.equal(await alertCount(id, "record"), 0);
  await ok(collect(id, weights()));
});
test("Notification failure rolls back measurements and removes unused proof", async () => {
  const id = await startedPickup();
  const { Notification } = await import("../src/app/modules/notifications/notification.service.js");
  const fail = mock.method(Notification, "insertMany", async () => {
    throw new Error("Simulated failure");
  });
  try {
    assert.equal((await collect(id, withProof())).status, 500);
  } finally {
    fail.mock.restore();
  }
  const row = await stored(id);
  assert.equal(row?.decisionVersion, 3);
  assert.equal(row?.items[0].actualGrams, undefined);
  assert.equal(row?.finalFeeMinor, undefined);
  assert.ok(destroyed.includes(uploads.at(-1)!));
});
test("Concurrent record and confirm retries each save one transition and one Customer notification", async () => {
  const id = await startedPickup();
  for (const body of [weights(), confirmFee]) {
    const res = await Promise.all([collect(id, body), collect(id, body)]);
    assert.deepEqual(res.map((r) => r.status).sort(), [200, 409]);
    assert.equal(await alertCount(id, body.action), 1);
  }
  const row = await stored(id);
  assert.equal(row?.decisionVersion, 5);
  assert.equal(row?.requestStatus, "AWAITING_PAYMENT");
  assert.equal(row?.paymentStatus, "UNPAID");
  assert.equal(row?.feeConfirmedBy, await firstOperator());
  assert.ok(row?.feeConfirmedAt instanceof Date);
  assert.equal((await assignedView(id)).collectionOptions, undefined);
  const alerts = await notifications()
    .find({ requestId: oid(id), eventKey: /collection-/ })
    .toArray();
  assert.ok(alerts.every((n) => n.userId === row?.customerId));
  assert.match(alerts.find((n) => n.eventKey.endsWith("-confirm"))?.message, /৳/);
});
test("Fee confirmation cannot alter a calculation and failed notification leaves it unconfirmed", async () => {
  const id = await startedPickup();
  await ok(collect(id, weights("0", "2.005")));
  assert.equal((await collect(id, { ...confirmFee, finalFeeMinor: 0 })).status, 400);
  assert.equal((await collect(id, { ...weights(), version: 4 })).status, 409);
  const { Notification } = await import("../src/app/modules/notifications/notification.service.js");
  const fail = mock.method(Notification, "insertMany", async () => {
    throw new Error("Simulated failure");
  });
  try {
    assert.equal((await collect(id, confirmFee)).status, 500);
  } finally {
    fail.mock.restore();
  }
  assert.equal((await stored(id))?.requestStatus, "COLLECTED");
  await ok(collect(id, confirmFee));
  const detail = await customerView(id);
  assert.equal(detail.finalFeeMinor, 1404);
  assert.equal(detail.requestStatus, "AWAITING_PAYMENT");
  assert.equal(detail.paymentStatus, "UNPAID");
  assert.match(
    (await notifications().findOne({ eventKey: id + ":collection-confirm" }))?.message,
    /14\.04/,
  );
});

// Step 28 follows one pickup from submission to completion. Only the provider is simulated.
test("One request follows the full paid collection and recycling lifecycle", async () => {
  const id = await startedPickup();
  await ok(collect(id, weights()));
  await ok(collect(id, confirmFee));
  const order = await customerView(id);
  assert.equal(order.requestStatus, "AWAITING_PAYMENT");
  assert.equal(order.paymentStatus, "UNPAID");
  const original = process.env;
  const network = globalThis.fetch;
  const key = secret();
  let ref = "";
  try {
    process.env = {
      ...original,
      SSLCOMMERZ_SANDBOX_STORE_ID: "test",
      SSLCOMMERZ_SANDBOX_STORE_PASSWORD: secret(),
      SSLCOMMERZ_CALLBACK_ORIGIN: "https://callback.example.test",
    };
    globalThis.fetch = async (input, init) => {
      const url = new URL(String(input));
      if (url.origin === base) return network(input, init);
      assert.equal(url.origin, "https://sandbox.sslcommerz.com");
      if (url.pathname === "/gwprocess/v4/api.php") {
        assert.ok(init?.body instanceof URLSearchParams);
        ref = init.body.get("tran_id")!;
        return Response.json({
          status: "SUCCESS",
          sessionkey: key,
          GatewayPageURL: url.origin + "/checkout/test",
        });
      }
      return Response.json({
        status: "VALID",
        APIConnect: "DONE",
        sessionkey: key,
        tran_id: ref,
        currency: "BDT",
        amount: (order.finalFeeMinor / 100).toFixed(2),
        risk_level: "0",
        val_id: "v" + ref,
        bank_tran_id: "b" + ref,
      });
    };
    const attempt = await ok(api("/payments/checkout/" + id, "POST", { postcode: "1230" }));
    assert.equal(
      (await ok(api("/payments/" + attempt.attemptId + "/check", "POST", {}))).status,
      "PAID",
    );
  } finally {
    globalThis.fetch = network;
    process.env = original;
  }
  const view = await assignedView(id);
  assert.equal(view.requestStatus, "PAID");
  assert.equal(view.paymentStatus, "PAID");
  const patch = (body: object) => ok(api("/operator/recycling/" + id, "PATCH", body, staff));
  const first = await patch({
    action: "process",
    version: view.recyclingVersion,
    categoryId: paper,
    recyclableKg: "1.5",
    nonRecyclableKg: "0.005",
  });
  const second = await patch({
    action: "process",
    version: first.version,
    categoryId: glass,
    recyclableKg: "2",
    nonRecyclableKg: "0.005",
  });
  await patch({ action: "complete", version: second.version });
  const result = await customerView(id);
  assert.equal(result.paymentStatus, "PAID");
  assert.equal(result.requestStatus, "COMPLETED");
  assert.equal(result.finalFeeMinor, order.finalFeeMinor);
  assert.deepEqual(
    [...new Set(result.history.map((event: { to: string }) => event.to))],
    ["REQUESTED", "APPROVED", "SCHEDULED", "COLLECTED", "AWAITING_PAYMENT", "PAID", "COMPLETED"],
  );
  const { CollectionRequest } = await import("../src/app/modules/requests/request.model.js");
  assert.deepEqual([...CollectionRequest.schema.path("requestStatus").options.enum].sort(), [
    "APPROVED",
    "AWAITING_PAYMENT",
    "CANCELLED",
    "COLLECTED",
    "COMPLETED",
    "PAID",
    "REJECTED",
    "REQUESTED",
    "SCHEDULED",
  ]);
});

// Step 35.4. A test rate of BDT 10/kg maps one gram to one poisha.
test("Quote and submission enforce inclusive limits, including changed and legacy zero rates", async () => {
  const key = { _id: oid(paper) };
  const old = await materials().findOne(key);
  const rate = (n: number) => materials().updateOne(key, { $set: { pricePerKgMinor: n } });
  const one = (estimatedKg: string) => ({ ...form(), items: [{ categoryId: paper, estimatedKg }] });
  try {
    await rate(1000);
    for (const kg of ["0.999", "50000.001"]) assert.equal((await quote(one(kg))).status, 422);
    for (const [kg, expected] of [
      ["1", 1000],
      ["50000", 50000000],
    ] as const) {
      const draft = one(kg);
      const { review } = await ok(quote(draft));
      const receipt = await ok(create({ draft, review, submissionId: randomUUID() }));
      assert.equal(receipt.estimatedFeeMinor, expected);
    }
    const draft = one("1");
    const { review } = await ok(quote(draft));
    const count = await records().countDocuments();
    for (const price of [999, 0, 50000001]) {
      await rate(price);
      assert.equal((await create({ draft, review, submissionId: randomUUID() })).status, 422);
    }
    assert.equal(await records().countDocuments(), count);
  } finally {
    await rate(old!.pricePerKgMinor);
  }
});
test("An unpayable measurement cannot lock cancellation or trigger a proof upload", async () => {
  const id = await scheduledPickup();
  const before = await stored(id);
  const invalid = weights("0", "1").items;
  assert.equal((await collect(id, { action: "start", version: 2 })).status, 400);
  for (const items of [invalid, weights("99999", "0").items])
    assert.equal((await collect(id, { ...start, items })).status, 422);
  assert.deepEqual(await stored(id), before);
  assert.equal((await customerView(id)).canCancel, true);
  await ok(collect(id, start));
  const locked = await stored(id);
  const count = uploads.length;
  for (const body of [weights("0", "1"), weights("99999", "0")]) {
    assert.equal((await collect(id, withProof(body))).status, 422);
    assert.equal((await collect(id, body)).status, 422);
  }
  assert.equal(uploads.length, count);
  assert.deepEqual(await stored(id), locked);
  await ok(collect(id, weights()));
  await ok(collect(id, confirmFee));
  assert.equal((await customerView(id)).requestStatus, "AWAITING_PAYMENT");
});
test("Actual weights use original prices, exact rounding and the two inclusive boundaries", async () => {
  const { calculateCollection } = await import(
    "../src/app/modules/requests/collection.validation.js"
  );
  const calc = (kg: string, rate = 1000) =>
    calculateCollection(
      [{ categoryId: paper, savedUnitPriceMinor: rate }],
      [{ categoryId: paper, actualKg: kg }],
    );
  assert.equal(calc("1").finalFeeMinor, 1000);
  assert.equal(calc("50000").finalFeeMinor, 50000000);
  assert.equal(calc("0.5", 1999).finalFeeMinor, 1000);
  for (const kg of ["0.999", "50000.001"]) assert.throws(() => calc(kg));
  assert.throws(() => calc("1", 0));
});
test("Historic unsupported fees are flagged without modifying the request or enabling payment or recycling", async () => {
  const id = await startedPickup();
  await ok(collect(id, weights()));
  for (const [requestStatus, finalFeeMinor] of [
    ["COLLECTED", 0],
    ["AWAITING_PAYMENT", 999],
    ["AWAITING_PAYMENT", 50000001],
  ] as const) {
    await records().updateOne(
      { _id: oid(id) },
      {
        $set: {
          requestStatus,
          finalFeeMinor,
          ...(requestStatus === "AWAITING_PAYMENT" ? { feeConfirmedAt: new Date() } : {}),
        },
      },
    );
    const before = await stored(id);
    const row = await assignedView(id);
    assert.equal(row.feeReview, true);
    assert.equal(row.collectionOptions, undefined);
    assert.equal(row.recyclingVersion, undefined);
    assert.equal((await customerView(id)).feeReview, true);
    const items = await ok(getAs(queue + "?feeReview=1&search=" + before!.requestNumber));
    assert.equal(items.length, 1);
    assert.equal(items[0].feeReview, true);
    assert.equal((await getAs(root + "?feeReview=1", customer)).status, 403);
    assert.equal((await getAs(assignments + "?feeReview=1", staff)).status, 403);
    if (requestStatus === "COLLECTED") assert.equal((await collect(id, confirmFee)).status, 422);
    else
      assert.equal(
        (await api("/payments/checkout/" + id, "POST", { postcode: "1230" })).status,
        422,
      );
    assert.deepEqual(await stored(id), before);
  }
});
