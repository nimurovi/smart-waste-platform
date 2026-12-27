import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import "./offline.mjs";
import type { Principal } from "../src/app/modules/access/access.service.js";

let repl: MongoMemoryReplSet;
let dashboard: typeof import("../src/app/modules/reports/dashboard.service.js").dashboard;
const oid = () => new mongoose.Types.ObjectId();
const db = () => mongoose.connection.db!;
const requests = () => db().collection("collectionRequests");
const payments = () => db().collection("payments");
const user = (role: Principal["role"]): Principal => ({
  id: String(oid()),
  role,
  name: "Demo",
  email: "demo@example.test",
  phone: "",
});
const owner = user("CUSTOMER"),
  other = user("CUSTOMER"),
  op = user("OPERATOR"),
  second = user("OPERATOR"),
  admin = user("ADMIN");
const paper = oid(),
  glass = oid(),
  areaA = oid(),
  areaB = oid(),
  north = oid(),
  south = oid();
const dec = new Date("2025-12-31T17:59:59.999Z"),
  jan = new Date("2025-12-31T18:00:00.000Z"),
  prior = new Date("2025-01-04T11:00:00.000Z");
function item(
  id: mongoose.Types.ObjectId,
  grams: number,
  split?: number,
  center?: mongoose.Types.ObjectId,
) {
  return {
    categoryId: id,
    categoryName: id === paper ? "Paper" : id === glass ? "Glass" : "Metal",
    estimatedGrams: 99999,
    actualGrams: grams,
    processingStatus: split == null ? "PENDING" : "PROCESSED",
    ...(split == null
      ? {}
      : {
          processing: {
            recyclableGrams: split,
            nonRecyclableGrams: grams - split,
            centerId: center ?? null,
            centerName: center === north ? "North" : center ? "South" : null,
            processedAt: jan,
          },
        }),
  };
}
const make = (
  who: Principal,
  operator: Principal,
  requestStatus: string,
  createdAt: Date,
  items: ReturnType<typeof item>[],
  collectedAt?: Date,
) => {
  const _id = oid();
  return {
    _id,
    requestNumber: "SW-" + _id,
    customerId: who.id,
    operatorId: operator.id,
    requestStatus,
    createdAt,
    items,
    privateInfo: "hidden",
    pickup: { areaId: who === owner ? areaA : areaB, areaName: who === owner ? "West" : "East" },
    currency: "BDT",
    ...(collectedAt ? { collectedAt } : {}),
    paymentStatus: "UNPAID",
    paymentAttemptId: "ref-" + _id,
    finalFeeMinor: 0,
  };
};
const a = {
  ...make(
    owner,
    op,
    "COMPLETED",
    dec,
    [item(paper, 2000, 1500, north), item(glass, 3000, 2400, north)],
    jan,
  ),
  paymentStatus: "PAID",
  paidAt: jan,
  finalFeeMinor: 12999,
};
const b = {
  ...make(
    other,
    second,
    "PAID",
    prior,
    [item(glass, 4000, 1000, south), item(paper, 1500, 500), item(oid(), 500)],
    prior,
  ),
  paymentStatus: "PAID",
  paidAt: prior,
  finalFeeMinor: 1234,
};
const c = make(owner, op, "AWAITING_PAYMENT", dec, [item(paper, 1250)], dec);
const uncollected = make(other, second, "SCHEDULED", jan, [item(paper, 9999)]);
const receipt = (row: typeof a) => ({
  customerId: row.customerId,
  requestId: row._id,
  attemptId: row.paymentAttemptId,
  status: "PAID",
  currency: "BDT",
  transactionId: "tx" + row._id,
  validationId: "v" + row._id,
  paidAt: row.paidAt,
  amountMinor: row.finalFeeMinor,
});
async function report(actor: Principal) {
  return JSON.parse(JSON.stringify(await dashboard(actor)));
}
before(async () => {
  repl = await MongoMemoryReplSet.create({ replSet: { count: 1, ip: "127.0.0.1" } });
  const uri = repl.getUri("dashboards");
  process.env.DATABASE_URL = uri;
  await mongoose.connect(uri);
  ({ dashboard } = await import("../src/app/modules/reports/dashboard.service.js"));
});
after(async () => {
  await mongoose.disconnect();
  await repl?.stop();
});
async function clear() {
  await Promise.all([
    requests().deleteMany({}),
    payments().deleteMany({}),
    db().collection("user").deleteMany({}),
  ]);
}
beforeEach(async () => {
  await clear();
  await db()
    .collection("user")
    .insertMany(
      [owner, other, op, second, admin].map((u, i) => ({
        _id: new mongoose.Types.ObjectId(u.id),
        role: u.role,
        isActive: i !== 3,
      })),
    );
  await requests().insertMany([a, b, c, uncollected]);
  await payments().insertMany([
    receipt(a),
    receipt(b),
    {
      ...receipt(a),
      status: "FAILED",
      attemptId: "earlier",
      transactionId: "failed",
      validationId: "failed",
    },
  ]);
});
test("An empty database has no synthetic categories, payments or pickups", async () => {
  await clear();
  const data = await report(admin);
  assert.equal(data.total, 0);
  assert.deepEqual(data.counts, {});
  for (const key of [
    "submissions",
    "collections",
    "categories",
    "centers",
    "areas",
    "recent",
    "revenue",
  ])
    assert.deepEqual(data[key], []);
  for (const key of [
    "totalRevenueMinor",
    "recyclableGrams",
    "nonRecyclableGrams",
    "operatorCount",
    "customerCount",
    "collectedGrams",
  ])
    assert.equal(data[key], 0);
});
test("Two Customers and two Operators have isolated records and exact totals", async () => {
  const mine = await report(owner);
  assert.equal(mine.total, 2);
  assert.equal(mine.collectedGrams, 6250);
  assert.equal(mine.totalPaidMinor, 12999);
  assert.deepEqual(mine.counts, { COMPLETED: 1, AWAITING_PAYMENT: 1 });
  assert.deepEqual(
    mine.recent.map((r: { requestNumber: string }) => r.requestNumber),
    [c.requestNumber, a.requestNumber],
  );
  assert.doesNotMatch(
    JSON.stringify(mine),
    /hidden|customerId|operatorId|operatorCount|areas|centers|revenue|categories|validationId/,
  );
  const theirs = await report(other);
  assert.equal(theirs.collectedGrams, 6000);
  assert.equal(theirs.totalPaidMinor, 1234);
  const data = await report(admin);
  assert.equal(data.total, 4);
  assert.equal(data.customerCount, 2);
  assert.equal(data.operatorCount, 2);
  assert.equal(data.collectedGrams, 12250);
});
test("Operator totals, monthly pickups and category weights follow current assignment", async () => {
  const data = await report(op);
  assert.deepEqual(data.counts, { COMPLETED: 1, AWAITING_PAYMENT: 1 });
  assert.equal(data.total, 2);
  assert.equal(data.collectedGrams, 6250);
  assert.deepEqual(data.collections, [
    { _id: "2025-12", grams: 1250, count: 1 },
    { _id: "2026-01", grams: 5000, count: 1 },
  ]);
  assert.deepEqual(
    data.categories.map((x: { grams: number }) => x.grams),
    [3250, 3000],
  );
  assert.doesNotMatch(
    JSON.stringify(data),
    /revenue|Revenue|totalPaidMinor|operatorCount|customerCount|centers|areas|submissions/,
  );
  assert.equal((await report(second)).collectedGrams, 6000);
});
test("Dhaka month boundaries separate submission, collection and settlement, including different years", async () => {
  const data = await report(admin);
  assert.deepEqual(data.submissions, [
    { _id: "2025-01", count: 1 },
    { _id: "2025-12", count: 2 },
    { _id: "2026-01", count: 1 },
  ]);
  assert.deepEqual(data.collections, [
    { _id: "2025-01", grams: 6000, count: 1 },
    { _id: "2025-12", grams: 1250, count: 1 },
    { _id: "2026-01", grams: 5000, count: 1 },
  ]);
  assert.deepEqual(data.revenue, [
    { _id: "2025-01", minor: 1234 },
    { _id: "2026-01", minor: 12999 },
  ]);
  assert.equal(data.totalRevenueMinor, 14233);
});
test("Only processed lines enter the two recycling totals. Multi-material pickups count once per area and center", async () => {
  const data = await report(admin);
  assert.equal(data.recyclableGrams, 5400);
  assert.equal(data.nonRecyclableGrams, 5100);
  assert.deepEqual(
    data.centers.map((x: Record<string, unknown>) => [
      x._id,
      x.count,
      x.recyclableGrams,
      x.nonRecyclableGrams,
    ]),
    [
      [String(north), 1, 3900, 1100],
      [String(south), 1, 1000, 3000],
      [null, 1, 500, 1000],
    ],
  );
  assert.deepEqual(data.areas, [
    { _id: String(areaA), name: "West", count: 2, grams: 6250 },
    { _id: String(areaB), name: "East", count: 1, grams: 6000 },
  ]);
  assert.deepEqual(
    data.categories.map((x: { grams: number }) => x.grams),
    [7000, 4750, 500],
  );
});
test("Settlements require validation and a matching paid pickup, currency, fee and owner", async () => {
  const payment = receipt(a);
  for (const change of [
    { status: "PENDING" },
    { paidAt: null },
    { currency: "USD" },
    { transactionId: "" },
    { validationId: null },
    { amountMinor: 13000 },
    { customerId: other.id },
    { attemptId: "stale" },
  ]) {
    await payments().updateOne({ requestId: a._id, status: { $ne: "FAILED" } }, { $set: change });
    try {
      assert.equal((await report(admin)).totalRevenueMinor, 1234);
      assert.equal((await report(owner)).totalPaidMinor, 0);
    } finally {
      await payments().updateOne(
        { requestId: a._id, status: { $ne: "FAILED" } },
        { $set: payment },
      );
    }
  }
});
test("Dashboard results change immediately after reassignment", async () => {
  await requests().updateOne({ _id: uncollected._id }, { $set: { operatorId: op.id } });
  assert.equal((await report(op)).counts.SCHEDULED, 1);
  assert.equal((await report(second)).counts.SCHEDULED, undefined);
  assert.equal((await report(owner)).total, 2);
});
test("All nine request statuses count once and five recent requests are scoped and stable", async () => {
  const rows = ["APPROVED", "REQUESTED", "REJECTED", "CANCELLED", "COLLECTED"].map((status) =>
    make(owner, op, status, jan, []),
  );
  await requests().insertMany(rows);
  const data = await report(admin);
  assert.equal(data.total, 9);
  assert.equal(Object.keys(data.counts).length, 9);
  assert.ok(Object.values(data.counts).every((v) => v === 1));
  assert.equal(data.recent.length, 5);
  assert.equal((await report(owner)).recent[0].requestNumber, rows.at(-1)!.requestNumber);
});

test("The database design example counts one 8 kg pickup, 7 kg recyclable and BDT 76 after a retry", async () => {
  await clear();
  const plastic = {
    ...item(oid(), 6000, 5000, north),
    categoryName: "Plastic",
    estimatedGrams: 5000,
  };
  const paperLine = { ...item(paper, 2000, 2000, north), estimatedGrams: 3000 };
  const request = {
    ...a,
    items: [plastic, paperLine],
    finalFeeMinor: 7600,
    estimatedFeeMinor: 7400,
  };
  await requests().insertOne(request);
  const success = receipt(request);
  await payments().insertMany([
    { ...success, status: "FAILED", attemptId: "first", transactionId: "old", validationId: "old" },
    success,
  ]);
  const data = await report(admin);
  assert.equal(data.total, 1);
  assert.equal(data.collectedGrams, 8000);
  assert.equal(data.recyclableGrams, 7000);
  assert.equal(data.nonRecyclableGrams, 1000);
  assert.equal(data.totalRevenueMinor, 7600);
  assert.deepEqual(data.revenue, [{ _id: "2026-01", minor: 7600 }]);
  assert.deepEqual(data.collections, [{ _id: "2026-01", count: 1, grams: 8000 }]);
  assert.equal(data.areas[0].count, 1);
  assert.equal(data.centers[0].count, 1);
  assert.equal((await report(owner)).totalPaidMinor, 7600);
  assert.equal((await report(op)).collectedGrams, 8000);
});
