// Run only via the Step 35.6 launcher. The child starts in the project's server folder.
// Nothing in this script uses a running application server or a saved database URL.
import { createRequire } from "node:module";
import { randomBytes, randomUUID } from "node:crypto";
import { writeFileSync, readFileSync, existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { deflateSync, crc32 } from "node:zlib";

const require = createRequire(resolve("package.json"));
const load = (path) => import(pathToFileURL(resolve("src", path + ".ts")).href);
const origin = "http://localhost:3000";
if (process.argv[2] !== "--live")
  throw new Error("Use the verification launcher or explicitly opt in with --live.");
const journal =
  process.env.SW_RUN_LOG || resolve(mkdtempSync(resolve(tmpdir(), "sw356-")), "assets.json");
const report = (line) => console.log("[SW356] " + line);
class CheckFailure extends Error {}
function check(ok, label) {
  if (!ok) throw new CheckFailure(label);
}
let stage = "configuration",
  stopped = false,
  errors = 0;
function step(label) {
  stage = label;
  check(!stopped, "interrupted");
  report("RUN " + label);
}
function pass(label) {
  report("PASS " + label);
}
const code = (e) => {
  const status = Number(e?.http_code ?? e?.error?.http_code);
  if (Number.isInteger(status) && status >= 400 && status <= 599) return "HTTP " + status;
  const value = e?.cause?.code ?? e?.code;
  if (
    [
      "ETIMEDOUT",
      "ECONNRESET",
      "ECONNREFUSED",
      "EAI_AGAIN",
      "ENOTFOUND",
      "ENETUNREACH",
      "UND_ERR_CONNECT_TIMEOUT",
      "CERT_HAS_EXPIRED",
      "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
      "ERR_MODULE_NOT_FOUND",
    ].includes(value)
  )
    return value;
  return e instanceof CheckFailure
    ? e.message
    : e?.name === "TimeoutError"
      ? "timeout"
      : "request or setup error";
};
function fail(e) {
  errors++;
  report("FAIL " + stage + " - " + code(e));
}
process.on("SIGINT", () => {
  stopped = true;
});
process.on("SIGTERM", () => {
  stopped = true;
});
const ledger = new Map();
function saveJournal() {
  writeFileSync(
    journal,
    JSON.stringify(
      [...ledger.values()].map(({ id, type, confirmed, removed }) => ({
        id,
        type,
        confirmed,
        removed,
      })),
      null,
      2,
    ),
    { mode: 0o600 },
  );
}
let cloud, remove, db, mongoose, repl, server, base;
const byId = (id) => new mongoose.Types.ObjectId(id);
const getUser = (user) => db.collection("user").findOne({ _id: byId(user.id) });
const requireAsset = (id, folder) => {
  const row = ledger.get(id);
  check(
    row?.confirmed && !row.removed && row.folder === folder,
    "missing or mismatched test upload",
  );
  return row;
};
const folders = [
  "customer-profiles",
  "operator-profiles",
  "categories",
  "waste",
  "collection-proofs",
];
// Observe actual provider outcomes. Refuse deletion outside confirmed, newly created test IDs.
function guard() {
  const upload = cloud.uploader.upload_stream.bind(cloud.uploader);
  const destroy = cloud.uploader.destroy.bind(cloud.uploader);
  cloud.uploader.upload_stream = (options, callback) => {
    const id = options.public_id,
      type = options.type;
    const folder = id.split("/")[1];
    check(
      !stopped &&
        ledger.size < 9 &&
        !ledger.has(id) &&
        folders.includes(folder) &&
        /^smart-waste\/[a-z-]+\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
          id,
        ) &&
        options.resource_type === "image" &&
        options.overwrite === false &&
        type === (folder === "categories" ? "upload" : "authenticated"),
      "unexpected upload",
    );
    const row = { id, type, folder, confirmed: false, removed: false };
    ledger.set(id, row);
    saveJournal();
    return upload({ ...options, timeout: 45000 }, (err, result) => {
      if (
        err ||
        !result ||
        result.existing ||
        result.public_id !== id ||
        !result.asset_id ||
        result.resource_type !== "image" ||
        result.type !== type
      ) {
        report("WARN provider upload - " + code(err));
        callback(new Error("unconfirmed upload"));
        return;
      }
      row.confirmed = true;
      row.asset = result.asset_id;
      row.url = result.secure_url;
      saveJournal();
      callback(null, result);
    });
  };
  cloud.uploader.destroy = async (id, options) => {
    const row = ledger.get(id);
    check(
      row?.confirmed &&
        !row.removed &&
        row.type === options.type &&
        options.resource_type === "image" &&
        options.invalidate === true,
      "blocked unowned deletion",
    );
    const result = await destroy(id, { ...options, timeout: 30000 });
    if (result.result === "ok") {
      row.removed = true;
      saveJournal();
    }
    return result;
  };
}
async function resource(row) {
  try {
    return await cloud.api.resource(row.id, {
      resource_type: "image",
      type: row.type,
      timeout: 20000,
    });
  } catch (e) {
    if ((e?.http_code ?? e?.error?.http_code) === 404) return null;
    throw e;
  }
}
async function present(row) {
  for (const ms of [0, 700, 2000]) {
    if (ms) await delay(ms);
    const info = await resource(row);
    if (info) {
      check(
        info.asset_id === row.asset && info.public_id === row.id && info.type === row.type,
        "asset identity mismatch",
      );
      return;
    }
  }
  throw new CheckFailure("asset missing from Cloudinary inventory");
}
async function absent(row) {
  if (row.absenceConfirmed) return;
  check(row.removed, "application did not confirm deletion");
  for (const ms of [0, 900, 2500]) {
    if (ms) await delay(ms);
    if ((await resource(row)) === null) {
      row.absenceConfirmed = true;
      return;
    }
  }
  throw new CheckFailure("asset still present in Cloudinary inventory");
}
async function finish() {
  stage = "test asset cleanup";
  for (const row of ledger.values()) {
    try {
      if (!row.confirmed) {
        // An interrupted upload may never have reached storage. Never delete on a guessed ID.
        check(
          (await resource(row)) === null,
          "unconfirmed upload needs review in the local journal",
        );
        continue;
      }
      if (!row.removed) {
        check(
          (await remove({ publicId: row.id, deliveryType: row.type })) === "deleted",
          "delete not confirmed",
        );
      }
      await absent(row);
    } catch (e) {
      fail(e);
    }
  }
  const all = [...ledger.values()].filter((a) => a.confirmed);
  report(
    "CLEANUP " +
      all.filter((a) => a.removed).length +
      " of " +
      all.length +
      " confirmed uploads deleted",
  );
  server?.closeAllConnections();
  server?.close();
  if (mongoose) await mongoose.disconnect();
  if (repl) await repl.stop();
}
function png(seed) {
  function int(n) {
    const b = Buffer.alloc(4);
    b.writeUInt32BE(n);
    return b;
  }
  function chunk(name, value) {
    const data = Buffer.concat([Buffer.from(name), value]);
    return Buffer.concat([int(value.length), data, int(crc32(data))]);
  }
  const color = Buffer.from([seed * 23, 120, 180]);
  const row = Buffer.concat([Buffer.alloc(1), ...Array(32).fill(color)]);
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", Buffer.concat([int(32), int(32), Buffer.from([8, 2, 0, 0, 0])])),
    chunk("IDAT", deflateSync(Buffer.concat(Array(32).fill(row)))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
function form(seed, values = {}, key = "image") {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, String(v));
  f.set(key, new Blob([png(seed)], { type: "image/png" }), "sample.png");
  return f;
}
async function fetchImage(url, row, mode) {
  let address = new URL(url);
  const signed = mode === "signed";
  if (signed) {
    const q = address.searchParams,
      until = Number(q.get("expires_at")),
      now = Math.floor(Date.now() / 1000);
    check(
      address.origin === "https://api.cloudinary.com" &&
        q.get("public_id") === row.id &&
        q.get("type") === "authenticated" &&
        q.get("signature") &&
        until > now &&
        until <= now + 310,
      "invalid signed image link",
    );
  }
  for (let hop = 0; hop < 4; hop++) {
    check(
      ["https://api.cloudinary.com", "https://res.cloudinary.com"].includes(address.origin) &&
        !address.username &&
        !address.password,
      "unexpected delivery host",
    );
    const r = await fetch(address, {
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(22000),
    });
    if (mode === "unsigned") {
      await r.body?.cancel();
      check([401, 403, 404].includes(r.status), "unsigned delivery HTTP " + r.status);
      return;
    }
    if ([301, 302, 303, 307, 308].includes(r.status) && r.headers.has("location")) {
      await r.body?.cancel();
      address = new URL(r.headers.get("location"), address);
      continue;
    }
    check(r.ok, "image delivery HTTP " + r.status);
    check(r.headers.get("content-type")?.startsWith("image/png"), "unexpected image type");
    const bytes = Buffer.from(await r.arrayBuffer());
    check(
      bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" && bytes.length > 40,
      "invalid PNG",
    );
    return;
  }
  throw new CheckFailure("unexpected delivery redirects");
}
async function protectedAsset(row) {
  await present(row);
  check(
    row.type === "authenticated" && new URL(row.url).pathname.includes("/image/authenticated/"),
    "wrong protected delivery type",
  );
  const unsigned = cloud.url(row.id, {
    secure: true,
    type: "authenticated",
    sign_url: false,
    format: "png",
  });
  await fetchImage(unsigned, row, "unsigned");
}
async function setup() {
  delete process.env.CLOUDINARY_URL;
  const parsed = existsSync(".env") ? require("dotenv").parse(readFileSync(".env")) : {};
  for (const key of ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"]) {
    const value = (process.env[key] ?? parsed[key] ?? "").trim();
    check(value && value !== "test", "missing local Cloudinary setting");
    process.env[key] = value;
  }
  // Do not inherit a database, a session, or any other external integration.
  Object.assign(process.env, {
    NODE_ENV: "test",
    BETTER_AUTH_SECRET: randomBytes(36).toString("hex"),
    CLIENT_URL: origin,
    BETTER_AUTH_URL: "http://localhost:5000",
    PORT: "5000",
    DATABASE_URL: "mongodb://127.0.0.1:1/unused",
    CLOUDINARY_URL: "",
    RUN_CLOUDINARY_TESTS: "0",
  });
  stage = "temporary database";
  mongoose = require("mongoose");
  const { MongoMemoryReplSet } = require("mongodb-memory-server-core");
  repl = await MongoMemoryReplSet.create({ replSet: { count: 1, ip: "127.0.0.1" } });
  const uri = repl.getUri("sw356_" + randomBytes(8).toString("hex"));
  check(
    /^mongodb:\/\/127\.0\.0\.1:\d+\/sw356_[a-f0-9]+(?:\?|$)/.test(uri),
    "expected isolated local MongoDB",
  );
  process.env.DATABASE_URL = uri;
  await mongoose.connect(uri);
  db = mongoose.connection.db;
  stage = "application startup";
  cloud = (await load("app/config/cloudinary")).default;
  remove = (await load("app/utils/deleteFromCloudinary")).default;
  guard();
  const app = (await load("app")).default;
  const auth = (await load("app/modules/auth/auth")).default();
  await auth.$context;
  (await load("app/modules/auth/auth.route")).default(auth);
  (await load("app/modules/access/access.route")).registerAccessRoutes(auth);
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = "http://127.0.0.1:" + server.address().port;
  pass("Isolated MongoDB and Express started");
}
async function account(role) {
  const email = randomUUID() + "@example.test",
    password = randomBytes(20).toString("hex");
  async function post(path, body) {
    const res = await fetch(base + "/api/auth/" + path, {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    check(res.ok, path + " HTTP " + res.status);
    return res;
  }
  const { user } = await (
    await post("sign-up/email", { email, password, name: "Test " + role, phone: "+8801700000000" })
  ).json();
  await db.collection("user").updateOne({ _id: byId(user.id) }, { $set: { role } });
  const session = await post("sign-in/email", { email, password });
  return { id: user.id, cookie: session.headers.get("set-cookie").split(";")[0] };
}
async function api(who, path, method = "GET", body, expected = 200) {
  check(!stopped, "interrupted");
  const headers = {};
  if (who) {
    if (!who.token || Date.now() > who.expires) {
      const res = await fetch(base + "/api/auth/token", { headers: { cookie: who.cookie } });
      check(res.ok, "session token HTTP " + res.status);
      who.token = (await res.json()).token;
      who.expires = Date.now() + 180000;
    }
    headers.Authorization = "Bearer " + who.token;
  }
  if (body && !(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }
  const res = await fetch(base + "/api/v1" + path, {
    method,
    headers,
    body,
    redirect: "error",
    signal: AbortSignal.timeout(110000),
  });
  check(
    res.status === expected,
    method +
      " " +
      path.split("?")[0].replace(/[a-f0-9]{24}/g, "ID") +
      " expected " +
      expected +
      " got " +
      res.status,
  );
  if (expected >= 400) {
    await res.body?.cancel();
    return;
  }
  if (res.headers.get("content-type") === "image/jpeg") {
    check(res.headers.get("cache-control")?.includes("no-store"), "missing no-store");
    const bytes = Buffer.from(await res.arrayBuffer());
    check(bytes.length > 40 && bytes[0] === 255 && bytes[1] === 216, "invalid thumbnail");
    return bytes;
  }
  return (await res.json()).data;
}
async function verify() {
  step("Temporary accounts");
  const admin = await account("ADMIN"),
    user = await account("CUSTOMER"),
    other = await account("CUSTOMER"),
    op = await account("OPERATOR"),
    unused = await account("OPERATOR");
  const me = () => api(user, "/me");
  const photo = (v) => "/me/photo?version=" + v;
  const opPath = "/admin/operators/" + op.id;
  step("Customer photo");
  check(!(await me()).photoVersion, "initial photo not empty");
  await api(null, photo(user.id), "GET", undefined, 401);
  await api(op, photo(user.id), "GET", undefined, 403);
  let previous, priorVersion, oldBytes;
  for (const i of [1, 2]) {
    const result = await api(user, photo(priorVersion ?? user.id), "PUT", form(i));
    const current = await me();
    const v = current.photoVersion;
    check(
      v &&
        v !== priorVersion &&
        v === result.photoVersion &&
        !result.cleanupPending &&
        !current.customerPhoto &&
        !current.publicId,
      "Customer photo version or cleanup",
    );
    const row = requireAsset((await getUser(user)).customerPhoto.publicId, "customer-profiles");
    await protectedAsset(row);
    const data = await api(user, photo(v));
    check(
      Buffer.isBuffer(data) && (!oldBytes || !oldBytes.equals(data)),
      "thumbnail did not update",
    );
    for (const method of ["GET", "PUT", "DELETE"])
      await api(other, photo(v), method, undefined, 409);
    if (previous) {
      await absent(previous);
      await api(user, photo(priorVersion), "DELETE", undefined, 409);
    }
    previous = row;
    priorVersion = v;
    oldBytes = data;
  }
  await api(user, photo(priorVersion), "DELETE");
  check(!(await me()).photoVersion, "profile photo still linked");
  await absent(previous);
  pass("Customer upload, private thumbnail, isolation, replacement and removal");

  step("Operator photo");
  check(!(await api(admin, opPath)).photoUrl, "unexpected initial Operator photo");
  await api(user, opPath, "GET", undefined, 403);
  await api(op, opPath + "/photo", "PUT", undefined, 403);
  previous = null;
  for (const i of [3, 4]) {
    await api(admin, opPath + "/photo", "PUT", form(i));
    const row = requireAsset((await getUser(op)).operatorPhoto.publicId, "operator-profiles");
    await protectedAsset(row);
    await fetchImage((await api(admin, opPath)).photoUrl, row, "signed");
    if (previous) await absent(previous);
    previous = row;
  }
  await api(admin, opPath + "/photo", "DELETE");
  check(!(await api(admin, opPath)).photoUrl, "Operator photo still linked");
  await absent(previous);
  pass("Operator upload, Admin access, replacement and removal");

  step("Public category");
  const categories = "/admin/categories";
  const fields = {
    name: "Test material",
    description: "Temporary test",
    active: true,
    pricePerKg: "12",
    acceptedExamples: "Paper",
  };
  const category = await api(admin, categories, "POST", form(5, fields), 201);
  const image = async (cat) => {
    const doc = await db.collection("wasteCategories").findOne({ _id: byId(cat.id) });
    const row = requireAsset(doc.image.publicId, "categories");
    const entry = (await api(null, "/catalog/categories")).find((item) => item.id === cat.id);
    check(entry?.imageUrl === row.url && row.type === "upload", "wrong public image");
    await present(row);
    await fetchImage(entry.imageUrl, row, "public");
    return row;
  };
  const first = await image(category);
  const changed = await api(
    admin,
    categories + "/" + category.id,
    "PATCH",
    form(6, { ...fields, revision: category.revision }),
  );
  await absent(first);
  const current = await image(changed);
  const extra = await api(
    admin,
    categories,
    "POST",
    form(7, { ...fields, name: "Unused test material" }),
    201,
  );
  const disposable = await image(extra);
  const deleted = await api(admin, categories + "/" + extra.id, "DELETE", {
    revision: extra.revision,
  });
  check(deleted.action === "deleted", "unused category was retained");
  await absent(disposable);
  pass("Public category delivery, replacement and deletion of unused images");

  const area = await api(
    admin,
    "/admin/areas",
    "POST",
    { name: "Temporary area", description: "Test", cityOrDistrict: "Dhaka", active: true },
    201,
  );
  const future = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  const draft = {
    items: [{ categoryId: category.id, estimatedKg: "2" }],
    pickup: {
      areaId: area.id,
      address: "Test address",
      preferredDate: future(3),
      preferredSlot: "morning",
    },
  };
  const items = [{ categoryId: category.id, actualKg: "2" }];
  for (const withPhotos of [false, true]) {
    step(withPhotos ? "Waste photo" : "Pickup without optional images");
    const { review } = await api(user, "/requests/estimate", "POST", draft);
    const payload = { review, draft, submissionId: randomUUID() };
    const before = ledger.size;
    const submitted = await api(
      user,
      "/requests",
      "POST",
      withPhotos ? form(8, { payload: JSON.stringify(payload) }, "photo_" + category.id) : payload,
      201,
    );
    const id = submitted.id;
    const a = "/admin/requests/" + id,
      c = "/requests/" + id,
      o = "/operator/requests/" + id;
    const read = () => db.collection("collectionRequests").findOne({ _id: byId(id) });
    let waste;
    if (withPhotos) {
      waste = requireAsset((await read()).items[0].wasteImage.publicId, "waste");
      await protectedAsset(waste);
      await fetchImage((await api(user, c)).items[0].photoUrl, waste, "signed");
      pass("Customer waste upload and signed delivery");
    }
    await api(admin, a + "/decision", "PATCH", {
      action: "approve",
      operatorId: op.id,
      version: 0,
    });
    await api(op, o + "/schedule", "PATCH", {
      confirmedDate: future(5),
      confirmedSlot: "afternoon",
      version: 1,
    });
    await api(op, o + "/collection", "PATCH", { action: "start", version: 2, items });
    const notes = "Disposable proof check";
    const command = { action: "record", version: 3, items, ...(withPhotos ? { notes } : {}) };
    if (withPhotos) {
      step("Collection proof and role checks");
      await api(
        unused,
        o + "/collection",
        "PATCH",
        form(9, { payload: JSON.stringify(command) }),
        404,
      );
      check(ledger.size === before + 1, "unassigned Operator triggered storage");
    }
    await api(
      op,
      o + "/collection",
      "PATCH",
      withPhotos ? form(9, { payload: JSON.stringify(command) }) : command,
    );
    const record = await read();
    await api(other, c, "GET", undefined, 404);
    await api(unused, o, "GET", undefined, 404);
    await api(null, c, "GET", undefined, 401);
    if (!withPhotos) {
      const view = await api(user, c);
      check(
        record.requestStatus === "COLLECTED" &&
          !record.collectionProof &&
          !record.items[0].wasteImage &&
          !view.proofUrl &&
          !view.items[0].photoUrl &&
          ledger.size === before,
        "optional photos unexpectedly required",
      );
      pass("Pickup, scheduling and collection without photos or notes");
      continue;
    }
    const proof = requireAsset(record.collectionProof.publicId, "collection-proofs");
    await protectedAsset(proof);
    for (const [actor, path] of [
      [user, c],
      [op, o],
      [admin, a],
    ]) {
      const view = await api(actor, path);
      check(
        view.collectionNotes === notes && !view.collectionProof && !view.items[0].wasteImage,
        "incorrect notes or exposed storage data",
      );
      await fetchImage(view.items[0].photoUrl, waste, "signed");
      await fetchImage(view.proofUrl, proof, "signed");
    }
    pass("Proof, notes, signed delivery and denied access for unrelated users");
  }
  step("Historical category retention");
  const archived = await api(admin, categories + "/" + category.id, "DELETE", {
    revision: changed.revision,
  });
  check(archived.action === "deactivated", "category history was removed");
  await present(current);
  pass("Referenced category retained before fixture cleanup");
  check(
    ledger.size === 9 && [...ledger.values()].filter((row) => row.removed).length === 6,
    "unexpected image lifecycle",
  );
}

try {
  await setup();
  await verify();
} catch (e) {
  fail(e);
} finally {
  try {
    await finish();
  } catch (e) {
    fail(e);
  }
}
if (
  errors ||
  stopped ||
  ledger.size !== 9 ||
  [...ledger.values()].some((row) => !row.confirmed || !row.removed)
) {
  report("FAIL Verification incomplete. No checkpoints changed.");
  process.exitCode = 1;
} else report("PASS All five image types and all nine storage deletions verified");
