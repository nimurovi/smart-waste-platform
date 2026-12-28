import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import type { Server } from "node:http";
import { after, before, test, mock } from "node:test";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import { Writable } from "node:stream";
import "./offline.mjs";

const root = "/admin/categories";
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
before(async () => {
  replica = await MongoMemoryReplSet.create({ replSet: { count: 1, ip: "127.0.0.1" } });
  process.env.DATABASE_URL = replica.getUri("catalog_test");
  await mongoose.connect(process.env.DATABASE_URL);
  const cloud = (await import("../src/app/config/cloudinary.js")).default;
  mock.method(
    cloud.uploader,
    "upload_stream",
    (
      options: { public_id: string; type: string },
      callback: (error: Error | null, result?: object) => void,
    ) => {
      assert.equal(options.type, "upload");
      const id = options.public_id;
      uploads.push(id);
      return new Writable({
        write(_chunk, _encoding, done) {
          done();
        },
        final(done) {
          if (failUpload) callback(new Error("Simulated upload failure"));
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
let failUpload = false;
const area = "/admin/areas";
const center = "/admin/centers";
const categoryInput = {
  name: "Paper",
  description: "Clean and dry",
  acceptedExamples: "Office paper, Boxes",
  pricePerKg: "12.05",
  active: "true",
};
const areaInput = {
  name: "Central",
  cityOrDistrict: "Dhaka",
  description: "Town center",
  active: true,
};
const centerInput = { name: "Green Yard", active: true };

function category(extra: object = {}, file = true) {
  const form = new FormData();
  for (const [key, value] of Object.entries({ ...categoryInput, ...extra }))
    form.set(key, String(value));
  if (file)
    form.set(
      "image",
      new Blob(
        [
          Buffer.from(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
            "base64",
          ),
        ],
        { type: "image/png" },
      ),
      "test.png",
    );
  return form;
}
async function success(path: string, method = "GET", data?: object, token = admin) {
  const response = await api(path, method, data, token);
  const body = await response.json();
  assert.equal(response.status, method === "POST" ? 201 : 200, JSON.stringify(body));
  return body.data;
}

test("Anonymous, Customer and Operator cannot manage any catalog, including uploads", async () => {
  for (const path of [root, area, center])
    for (const token of ["", customer, staff]) {
      for (const [method, suffix] of [
        ["GET", ""],
        ["POST", ""],
        ["GET", "/bad"],
        ["PATCH", "/bad"],
        ["PATCH", "/bad/status"],
        ["DELETE", "/bad"],
      ] as const) {
        assert.equal(
          (await api(path + suffix, method, method === "POST" ? category() : undefined, token))
            .status,
          token ? 403 : 401,
        );
      }
    }
  assert.equal(uploads.length, 0);
});
test("Image is mandatory on create. Mismatched content and oversized data are rejected", async () => {
  assert.equal((await api(root, "POST", category({}, false))).status, 400);
  const fake = category();
  fake.set("image", new Blob(["invalid image"], { type: "image/png" }), "fake.png");
  assert.equal((await api(root, "POST", fake)).status, 415);
  fake.set(
    "image",
    new Blob([Buffer.alloc(5 * 1024 * 1024 + 1)], { type: "image/png" }),
    "large.png",
  );
  assert.equal((await api(root, "POST", fake)).status, 413);
  assert.equal(uploads.length, 0);
});
test("Bad prices, empty fields, bad statuses, duplicate examples and unexpected fields fail before upload", async () => {
  for (const input of [
    { name: " " },
    { description: "" },
    { active: "yes" },
    { role: "ADMIN" },
    { acceptedExamples: "" },
    { acceptedExamples: "one, ONE" },
    ...["0", "00.00", "0.0", "-8", "1.015", "NaN", "1e2", "1,000", ""].map((pricePerKg) => ({
      pricePerKg,
    })),
  ]) {
    assert.equal((await api(root, "POST", category(input))).status, 400);
  }
  assert.equal(uploads.length, 0);
});
test("Category stores integer poisha, parsed examples and a hosted image. Public output has no private keys", async () => {
  const item = await success(root, "POST", category());
  assert.equal(item.pricePerKgMinor, 1205);
  assert.deepEqual(item.acceptedExamples, ["Office paper", "Boxes"]);
  assert.equal(item.revision, 1);
  const doc = await db()
    .collection("wasteCategories")
    .findOne({ _id: oid(item.id) });
  assert.equal(doc?.image.publicId, uploads[0]);
  assert.equal(doc?.pricePerKgMinor, 1205);
  const visible = await success("/catalog/categories", "GET", undefined, "");
  assert.equal(visible.length, 1);
  assert.equal(visible[0].imageUrl, item.imageUrl);
  for (const key of ["nameKey", "image", "publicId", "revision", "active"])
    assert.ok(!(key in visible[0]));
  assert.equal((await api(root, "POST", category({ name: " PAPER " }))).status, 409);
});
test("Full edits retain the image unless replaced. Stale versions cannot overwrite changes", async () => {
  const item = await success(root, "POST", category({ name: "Glass" }));
  const url = root + "/" + item.id;
  const oldId = uploads.at(-1)!;
  const update = await success(
    url,
    "PATCH",
    category({ name: "Glass jars", revision: 1, pricePerKg: "9.7" }, false),
  );
  assert.equal(update.pricePerKgMinor, 970);
  assert.equal(update.imageUrl, item.imageUrl);
  assert.equal((await api(url, "PATCH", category({ name: "Changed", revision: 1 }))).status, 409);
  assert.equal((await api(url, "DELETE", { revision: 1 })).status, 409);
  const changed = await success(
    url,
    "PATCH",
    category({ name: "Glass jars", revision: 2, pricePerKg: "0.01" }),
  );
  assert.equal(changed.pricePerKgMinor, 1);
  assert.notEqual(changed.imageUrl, item.imageUrl);
  assert.ok(destroyed.includes(oldId));
  assert.equal((await success(url)).imageUrl, changed.imageUrl);
});
test("Upload failure creates no record and leaves an existing photo and price untouched", async () => {
  const item = await success(root, "POST", category({ name: "Cloth" }));
  failUpload = true;
  try {
    assert.equal((await api(root, "POST", category({ name: "No upload" }))).status, 502);
    assert.equal(
      (
        await api(
          root + "/" + item.id,
          "PATCH",
          category({ name: "Cloth", pricePerKg: "22", revision: 1 }),
        )
      ).status,
      502,
    );
  } finally {
    failUpload = false;
  }
  assert.equal(await db().collection("wasteCategories").countDocuments({ name: "No upload" }), 0);
  const row = await success(root + "/" + item.id);
  assert.equal(row.imageUrl, item.imageUrl);
  assert.equal(row.pricePerKgMinor, 1205);
});
test("Inactive categories are private, reactivation restores them, unused removal cleans the asset", async () => {
  const item = await success(root, "POST", category({ name: "Wood", active: false }));
  const id = uploads.at(-1)!;
  const path = root + "/" + item.id;
  const visible = async () =>
    (await success("/catalog/categories", "GET", undefined, "")).some(
      (v: { id: string }) => v.id === item.id,
    );
  assert.equal(await visible(), false);
  assert.equal((await success(path)).active, false);
  await success(path + "/status", "PATCH", { active: true, revision: 1 });
  assert.equal(await visible(), true);
  assert.equal((await success(path, "DELETE", { revision: 2 })).action, "deleted");
  assert.ok(destroyed.includes(id));
  assert.equal((await api(path)).status, 404);
});
test("Referenced categories are deactivated and historical prices, names and images survive", async () => {
  const item = await success(root, "POST", category({ name: "Plastic" }));
  const old = uploads.at(-1)!;
  const path = root + "/" + item.id;
  const records = db().collection("collectionRequests");
  const { insertedId } = await records.insertOne({
    requestNumber: "SW-CATALOG-CATEGORY",
    items: [
      {
        categoryId: oid(item.id),
        categoryName: item.name,
        imageUrl: item.imageUrl,
        savedUnitPriceMinor: 1205,
      },
    ],
  });
  const before = await records.findOne({ _id: insertedId });
  assert.equal((await success(path)).inUse, true);
  await success(path, "PATCH", category({ name: "Bottles", revision: 1, pricePerKg: "14" }));
  assert.ok(!destroyed.includes(old));
  assert.equal((await success(path, "DELETE", { revision: 2 })).action, "deactivated");
  assert.equal((await success(path)).active, false);
  assert.deepEqual(await records.findOne({ _id: insertedId }), before);
});
test("Area validation, case insensitive unique names within a district and required city", async () => {
  for (const bad of [
    { name: "" },
    { description: "" },
    { active: "maybe" },
    { cityOrDistrict: " " },
    { unknown: 1 },
  ]) {
    assert.equal((await api(area, "POST", { ...areaInput, ...bad })).status, 400);
  }
  await success(area, "POST", areaInput);
  assert.equal((await api(area, "POST", { ...areaInput, name: " CENTRAL " })).status, 409);
  assert.equal(
    (await success(area, "POST", { ...areaInput, cityOrDistrict: "Sylhet" })).name,
    "Central",
  );
});
test("Edit, disable and delete unused areas. Active feed excludes inactive areas", async () => {
  const item = await success(area, "POST", { ...areaInput, name: "Uptown" });
  const url = area + "/" + item.id;
  const changed = await success(url, "PATCH", { ...areaInput, name: "North", revision: 1 });
  assert.equal(changed.name, "North");
  assert.equal((await success("/catalog/areas", "GET", undefined, "")).length, 3);
  await success(url + "/status", "PATCH", { revision: 2, active: false });
  assert.equal((await success("/catalog/areas", "GET", undefined, "")).length, 2);
  assert.equal((await success(url, "DELETE", { revision: 3 })).action, "deleted");
  assert.equal((await api(url)).status, 404);
});
test("Referenced service areas survive removal and retain request snapshots", async () => {
  const item = await success(area, "POST", { ...areaInput, name: "Riverside" });
  const ref = { areaId: item.id, areaName: item.name };
  const records = db().collection("collectionRequests");
  const { insertedId } = await records.insertOne({ requestNumber: "SW-CATALOG-AREA", pickup: ref });
  const url = area + "/" + item.id;
  assert.equal((await success(url, "DELETE", { revision: 1 })).action, "deactivated");
  assert.equal((await success(url)).active, false);
  assert.deepEqual((await records.findOne({ _id: insertedId }))?.pickup, ref);
});
test("Active center options require Operator or Admin and show only active centers", async () => {
  const item = await success(center, "POST", centerInput);
  const url = center + "/" + item.id;
  const feed = "/catalog/centers";
  assert.equal((await api(feed, "GET", undefined, "")).status, 401);
  assert.equal((await api(feed, "GET", undefined, customer)).status, 403);
  assert.equal((await success(feed, "GET", undefined, staff))[0].id, item.id);
  const updated = await success(url, "PATCH", {
    name: "Green Depot",
    cityOrDistrict: "Dhaka",
    description: "Materials",
    revision: 1,
    active: true,
  });
  assert.equal(updated.cityOrDistrict, "Dhaka");
  await success(url + "/status", "PATCH", { active: false, revision: 2 });
  assert.equal((await success(feed)).length, 0);
  await success(url + "/status", "PATCH", { active: true, revision: 3 });
  assert.equal((await success(feed)).length, 1);
  assert.equal((await success(url, "DELETE", { revision: 4 })).action, "deleted");
});
test("Recycling references in processing history prevent permanent center deletion", async () => {
  const item = await success(center, "POST", { name: "East depot", active: true });
  await db()
    .collection("collectionRequests")
    .insertOne({
      requestNumber: "SW-CATALOG-CENTER",
      items: [{ processing: { centerId: oid(item.id) } }],
    });
  assert.equal(
    (await success(center + "/" + item.id, "DELETE", { revision: 1 })).action,
    "deactivated",
  );
  assert.equal((await success(center + "/" + item.id)).inUse, true);
});
test("Literal search, numeric sort, status filtering, stable pagination and counts", async () => {
  for (const [name, pricePerKg] of [
    ["Batch A", "10.00"],
    ["Batch B", "2.00"],
    ["Batch C", "2.00"],
  ]) {
    await success(root, "POST", category({ name, pricePerKg }));
  }
  const q = root + "?search=batch&status=active&sortBy=pricePerKgMinor&sortOrder=asc&limit=2";
  const first = await (await api(q)).json();
  assert.equal(first.meta.total, 3);
  assert.equal(first.meta.totalPages, 2);
  assert.deepEqual(
    first.data.items.map((i: { pricePerKgMinor: number }) => i.pricePerKgMinor),
    [200, 200],
  );
  assert.equal((await success(q + "&page=2")).items[0].name, "Batch A");
  assert.equal((await success(root + "?search=.*")).items.length, 0);
  assert.equal((await success(area + "?search=SYLHET")).items.length, 1);
  assert.equal((await success(center + "?status=inactive&search=depot")).items.length, 1);
  for (const bad of [
    "?active=false",
    "?status=all",
    "?limit=0",
    "?sortBy=pricePerKgMinor",
    "?page=-1",
  ]) {
    assert.equal((await api(area + bad)).status, 400);
  }
});
test("Conflicting center edits have one winner. Invalid IDs and stale status changes fail", async () => {
  const item = await success(center, "POST", centerInput);
  const path = center + "/" + item.id;
  const update = (name: string) => api(path, "PATCH", { name, active: true, revision: 1 });
  assert.deepEqual(
    (await Promise.all([update("First"), update("Second")])).map((v) => v.status).sort(),
    [200, 409],
  );
  assert.equal((await api(path + "/status", "PATCH", { revision: 1, active: false })).status, 409);
  assert.equal((await api(center + "/invalid")).status, 404);
  assert.equal((await api(path, "DELETE", {})).status, 400);
});

test("A positive-rate category can be edited with all 20 examples and multiline descriptions", async () => {
  const examples = Array.from({ length: 20 }, (_, i) => String(i).padEnd(80, "a"));
  const item = await success(
    root,
    "POST",
    category({
      name: "Packaging",
      pricePerKg: "0.01",
      acceptedExamples: examples.join("\n"),
      description: "X".repeat(598) + "\nY",
    }),
  );
  assert.equal(item.pricePerKgMinor, 1);
  assert.deepEqual(item.acceptedExamples, examples);
  const edit = await success(
    root + "/" + item.id,
    "PATCH",
    category(
      {
        name: item.name,
        pricePerKg: "0.02",
        acceptedExamples: examples.join(", "),
        description: item.description,
        revision: 1,
      },
      false,
    ),
  );
  assert.deepEqual(edit.acceptedExamples, examples);
  assert.equal(edit.description.length, 600);
});

test("Legacy free categories stay visible to Admin but require a positive rate before use", async () => {
  const item = await success(root, "POST", category({ name: "Legacy fee" }));
  const path = root + "/" + item.id;
  assert.equal(
    (await api(path, "PATCH", category({ revision: 1, pricePerKg: "0.00" }, false))).status,
    400,
  );
  await db()
    .collection("wasteCategories")
    .updateOne({ _id: oid(item.id) }, { $set: { pricePerKgMinor: 0 } });
  assert.equal((await success(path)).pricePerKgMinor, 0);
  assert.ok(!(await success("/catalog/categories")).some((r: { id: string }) => r.id === item.id));
  await success(path + "/status", "PATCH", { active: false, revision: 1 });
  assert.equal((await api(path + "/status", "PATCH", { active: true, revision: 2 })).status, 409);
  const repaired = await success(
    path,
    "PATCH",
    category({ name: item.name, revision: 2, pricePerKg: "0.01" }, false),
  );
  assert.equal(repaired.pricePerKgMinor, 1);
});
