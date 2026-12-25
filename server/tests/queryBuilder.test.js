import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import QueryBuilder from "../src/app/utils/QueryBuilder.js";
import { baseQuerySchema } from "../src/app/validations/query.validation.js";
let db;
// Temporary model for testing
const Pickup = mongoose.model("TestPickup", new mongoose.Schema({
    _id: Number,
    operatorId: String,
    requestNumber: String,
    customer: {
        name: String,
    },
    weight: Number,
    collected: Boolean,
    createdAt: Date,
    updatedAt: Date,
}));
// Generate temporary pickup records
function pickup(id, operatorId, name, weight, day) {
    return {
        _id: id,
        operatorId,
        requestNumber: "REQ-" + id,
        customer: { name },
        weight,
        collected: weight > 0,
        createdAt: new Date(Date.UTC(2026, 0, day)),
        updatedAt: new Date(Date.UTC(2026, 1, id)),
    };
}
// Start temporary database before testing
before(async () => {
    db = await MongoMemoryServer.create();
    await mongoose.connect(db.getUri());
    await Pickup.insertMany([
        pickup(1, "A", "Rafi", 0, 2),
        pickup(2, "A", "Green.Co", 5, 2),
        pickup(3, "A", "GreenXCo", 10, 1),
        pickup(4, "B", "Green.Co", 5, 3),
    ]);
});
// Close temporary database after testing
after(async () => {
    try {
        await mongoose.disconnect();
    }
    finally {
        await db?.stop();
    }
});
// Reusable query builder for Operator A
function query(params = {}) {
    return new QueryBuilder(Pickup, baseQuerySchema.parse(params), {
        operatorId: "A",
    });
}
const fields = ["requestNumber", "customer.name"];
// Test 1: Query validation
test("Rejects invalid pagination, sorting and unknown fields", () => {
    for (const input of [
        { page: "0" },
        { limit: "101" },
        { sortBy: "weight" },
        { sortOrder: "up" },
        { operatorId: "B" },
    ]) {
        assert.equal(baseQuerySchema.safeParse(input).success, false);
    }
});
// Test 2: Resource ownership
test("Default page and count include only operator A", async () => {
    const { data, meta } = await query().paginate();
    assert.deepEqual(data.map((row) => row._id), [2, 1, 3]);
    assert.deepEqual(meta, {
        page: 1,
        limit: 10,
        total: 3,
        totalPages: 1,
    });
});
// Test 3: Case-insensitive search
test("Search trims spaces and ignores case", async () => {
    const { data } = await query({
        search: " req-1 ",
    })
        .search(fields)
        .paginate();
    assert.deepEqual(data.map((row) => row._id), [1]);
});
// Test 4: Special character search
test("A dot in a customer name matches a literal dot", async () => {
    const { data, meta } = await query({
        search: "green.co",
    })
        .search(fields)
        .paginate();
    assert.deepEqual(data.map((row) => row._id), [2]);
    assert.equal(meta.total, 1);
});
// Test 5: Exact filtering
test("Filters keep false and zero and skip undefined", async () => {
    for (const builder of [
        query().filter("collected", false),
        query().filter("weight", 0),
    ]) {
        const { data } = await builder
            .filter("requestNumber", undefined)
            .paginate();
        assert.deepEqual(data.map((row) => row._id), [1]);
    }
});
// Test 6: Numeric range filtering
test("Search and inclusive weight range apply to data and count", async () => {
    const { data, meta } = await query({
        search: "green",
    })
        .search(fields)
        .range("weight", {
        min: 0,
        max: 5,
    })
        .paginate();
    assert.deepEqual(data.map((row) => row._id), [2]);
    assert.equal(meta.total, 1);
});
// Test 7: Date range filtering
test("Date range includes both boundaries", async () => {
    const rows = await query()
        .range("updatedAt", {
        min: new Date("2026-02-02"),
        max: new Date("2026-02-03"),
    })
        .sort()
        .build();
    assert.deepEqual(rows.map((row) => row._id), [2, 3]);
});
// Test 8: Invalid range handling
test("Invalid ranges return a 400 error", () => {
    assert.throws(() => query().range("weight", {
        min: 9,
        max: 5,
    }), { statusCode: 400 });
    assert.throws(() => query().range("weight", {
        min: NaN,
    }), { statusCode: 400 });
    assert.throws(() => query().range("createdAt", {
        max: new Date("invalid"),
    }), { statusCode: 400 });
});
// Test 9: Sorting
test("Supports ascending sort by updatedAt", async () => {
    const { data } = await query({
        sortBy: "updatedAt",
        sortOrder: "asc",
    }).paginate();
    assert.deepEqual(data.map((row) => row._id), [1, 2, 3]);
});
// Test 10: Stable pagination
test("Equal timestamps stay in stable order across pages", async () => {
    for (const [index, id] of [2, 1, 3].entries()) {
        const page = index + 1;
        const { data, meta } = await query({
            page: String(page),
            limit: "1",
        }).paginate();
        assert.deepEqual(data.map((row) => row._id), [id]);
        assert.deepEqual(meta, {
            page,
            limit: 1,
            total: 3,
            totalPages: 3,
        });
    }
});
// Test 11: Out-of-range pagination
test("A page past the last page keeps the filtered count", async () => {
    const result = await query({
        page: "2",
        limit: "2",
    })
        .filter("collected", true)
        .paginate();
    assert.deepEqual(result, {
        data: [],
        meta: {
            page: 2,
            limit: 2,
            total: 2,
            totalPages: 1,
        },
    });
});
// Test 12: Empty search results
test("No matches return an empty page with zero totals", async () => {
    const result = await query({
        search: "REQ-4",
    })
        .search(fields)
        .paginate();
    assert.deepEqual(result, {
        data: [],
        meta: {
            page: 1,
            limit: 10,
            total: 0,
            totalPages: 0,
        },
    });
});
//# sourceMappingURL=queryBuilder.test.js.map