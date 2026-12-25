import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import type { Server } from "node:http";

import express, { type Application } from "express";
import mongoose from "mongoose";
import { z } from "zod";

import app from "../src/app.js";
import globalErrorHandler from "../src/app/middlewares/globalErrorHandler.js";

const servers: Server[] = [];

let base: string;
let sample: string;

// Start temporary test servers
async function listen(api: Application) {
  const server = api.listen(0, "127.0.0.1");

  servers.push(server);

  await once(server, "listening");

  const address = server.address();

  assert.ok(address && typeof address === "object");

  return "http://127.0.0.1:" + address.port;
}

// Prepare test environment
before(async () => {
  base = await listen(app);

  const fixture = express();

  // Mongoose validation error
  fixture.get("/validation", (_req, _res, next) => {
    const error = new mongoose.Error.ValidationError();

    error.addError(
      "name",
      new mongoose.Error.ValidatorError({
        path: "name",
        message: "Category name is required",
      })
    );

    next(error);
  });

  // Duplicate key error
  fixture.get("/duplicate", (_req, _res, next) => {
    next(
      new mongoose.mongo.MongoServerError({
        message: "duplicate test record",
        code: 11000,
        keyPattern: { email: 1 },
      })
    );
  });

  // Invalid ObjectId error
  fixture.get("/cast", (_req, _res, next) => {
    next(
      new mongoose.Error.CastError(
        "ObjectId",
        "invalid-id",
        "_id"
      )
    );
  });

  // Zod validation error
  fixture.get("/zod", (_req, _res) => {
    z.object({
      items: z.array(
        z.object({
          estimatedWeight: z.number().positive(),
        })
      ),
    }).parse({
      items: [{ estimatedWeight: -5 }],
    });

    throw new Error("Expected the validation to fail");
  });

  // Unexpected server error
  fixture.get("/unknown", (_req, _res, next) => {
    next(new Error("PRIVATE_TEST_DETAIL"));
  });

  fixture.use(globalErrorHandler);

  sample = await listen(fixture);
});

// Close temporary test servers
after(async () => {
  for (const server of servers) {
    server.close();
    server.closeAllConnections();
  }
});

// Reusable error testing function
async function checkError(
  url: string,
  code: number,
  path: string,
  init?: RequestInit
) {
  const response = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(5000),
  });

  assert.equal(response.status, code);

  assert.match(
    response.headers.get("content-type") ?? "",
    /application\/json/
  );

  const body = (await response.json()) as {
    success: boolean;
    message: string;
    errorSources: {
      path: string;
      message: string;
    }[];
  };

  assert.equal(body.success, false);
  assert.ok(body.message);
  assert.ok(Array.isArray(body.errorSources));
  assert.equal(body.errorSources[0]?.path, path);
  assert.ok(body.errorSources[0]?.message);
  assert.ok(!("stack" in body));

  return body;
}

// Test 1 — Root API
test("GET / still works", async () => {
  const response = await fetch(base + "/", {
    signal: AbortSignal.timeout(5000),
  });

  assert.equal(response.status, 200);

  const body = (await response.json()) as {
    success: boolean;
  };

  assert.equal(body.success, true);
});

// Test 2 — Health check API
test("GET /api/v1/health still works", async () => {
  const response = await fetch(base + "/api/v1/health", {
    signal: AbortSignal.timeout(5000),
  });

  assert.equal(response.status, 200);

  const body = (await response.json()) as {
    success: boolean;
  };

  assert.equal(body.success, true);
});

// Test 3 — Not-found middleware
test("Unknown route returns the custom 404", async () => {
  const body = await checkError(
    base + "/api/v1/this-route-does-not-exist",
    404,
    ""
  );

  assert.equal(body.message, "API route not found");
});

// Test 4 — Invalid JSON
test("Malformed JSON returns 400", async () => {
  const body = await checkError(
    base + "/api/v1/this-route-does-not-exist",
    400,
    "",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: "{",
    }
  );

  assert.equal(body.message, "Invalid JSON format");
});

// Test 5 — Mongoose validation error
test("Mongoose validation returns 400", async () => {
  await checkError(sample + "/validation", 400, "name");
});

// Test 6 — Duplicate key error
test("MongoDB duplicate key returns 409", async () => {
  await checkError(sample + "/duplicate", 409, "email");
});

// Test 7 — Invalid ObjectId
test("Invalid ObjectId returns 400", async () => {
  await checkError(sample + "/cast", 400, "_id");
});

// Test 8 — Zod validation error
test("Zod reports a nested field path", async () => {
  await checkError(
    sample + "/zod",
    400,
    "items.0.estimatedWeight"
  );
});

// Test 9 — Unexpected server error
test("Unexpected error returns 500", async () => {
  const body = await checkError(
    sample + "/unknown",
    500,
    ""
  );

  assert.equal(body.message, "Internal Server Error");

  assert.doesNotMatch(
    JSON.stringify(body),
    /PRIVATE_TEST_DETAIL/
  );
});