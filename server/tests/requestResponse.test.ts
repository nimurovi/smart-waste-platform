import assert from "node:assert/strict";
import { once } from "node:events";
import { after, before, test } from "node:test";

import express from "express";
import type { ErrorRequestHandler } from "express";

import { z } from "zod";

import validateRequest from "../src/app/middlewares/validateRequest.js";
import sendResponse from "../src/app/utils/sendResponse.js";

// Create temporary Express application

const app = express();

app.use(express.json());

// Temporary pagination metadata

const meta = {
  page: 2,
  limit: 2,
  total: 3,
  totalPages: 2,
};

// Test route for paginated responses

app.get("/items", (_req, res) => {
  sendResponse(res, {
    statusCode: 200,
    message: "Items loaded",
    meta,
    data: ["Glass"],
  });
});

// Temporary Zod validation schema

const schema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),

  query: z.object({
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(100)
      .default(10),
  }),

  body: z.strictObject({
    name: z.string().trim().min(1),
    weight: z.number().positive(),
  }),
});

// Track controller executions

let controllerCalls = 0;

// Test route for request validation

app.post(
  "/items/:id",
  validateRequest(schema),
  (_req, res) => {
    controllerCalls += 1;

    sendResponse(res, {
      statusCode: 201,
      message: "Item created",
      data: res.locals.validated,
    });
  }
);

// Temporary error handler

const handleError: ErrorRequestHandler = (
  err,
  _req,
  res,
  _next
) => {
  res.sendStatus(
    err instanceof z.ZodError ? 400 : 500
  );
};

app.use(handleError);

// Start temporary server

const server = app.listen(0, "127.0.0.1");

let url: string;

before(async () => {
  if (!server.listening) {
    await once(server, "listening");
  }

  const address = server.address();

  assert.ok(
    address && typeof address !== "string"
  );

  url = "http://127.0.0.1:" + address.port;
});

// Close temporary server after testing

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((err) =>
      err ? reject(err) : resolve()
    );
  });
});

// Valid request data

const validBody = {
  name: "  Glass  ",
  weight: 5,
};

// Reusable POST request function

function post(
  path: string,
  body: object = validBody
) {
  return fetch(url + path, {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
    },

    body: JSON.stringify(body),
  });
}

// Test 1: Pagination metadata

test("Includes pagination metadata and list data", async () => {
  const response = await fetch(
    url + "/items"
  );

  assert.equal(response.status, 200);

  const result = JSON.parse(
    await response.text()
  );

  assert.equal(result.success, true);

  assert.equal(
    result.message,
    "Items loaded"
  );

  assert.deepEqual(result.meta, meta);

  assert.deepEqual(
    result.data,
    ["Glass"]
  );
});

// Test 2: Successful creation response

test("Returns 201 and omits unused pagination metadata", async () => {
  const response = await post("/items/7");

  assert.equal(response.status, 201);

  const result = JSON.parse(
    await response.text()
  );

  assert.equal(result.success, true);

  assert.equal(
    result.message,
    "Item created"
  );

  assert.equal(result.meta, undefined);
});

// Test 3: Request data transformation

test("Trims the name and converts params and query to numbers", async () => {
  const response = await post(
    "/items/7?limit=3"
  );

  assert.equal(response.status, 201);

  const result = JSON.parse(
    await response.text()
  );

  assert.deepEqual(result.data, {
    params: {
      id: 7,
    },

    query: {
      limit: 3,
    },

    body: {
      name: "Glass",
      weight: 5,
    },
  });
});

// Test 4: Default query value

test("Uses the default limit when omitted", async () => {
  const response = await post("/items/7");

  assert.equal(response.status, 201);

  const result = JSON.parse(
    await response.text()
  );

  assert.equal(
    result.data.query.limit,
    10
  );
});

// Reusable invalid request testing function

async function expectInvalid(
  path: string,
  body: object = validBody
) {
  const callsBefore = controllerCalls;

  const response = await post(path, body);

  const text = await response.text();

  assert.equal(response.status, 400, text);

  // Invalid requests must never reach the controller

  assert.equal(
    controllerCalls,
    callsBefore
  );
}

// Test 5: Invalid ID

test("Rejects a non-numeric ID", () => {
  return expectInvalid("/items/abc");
});

// Test 6: Invalid pagination limit

test("Rejects a limit above 100", () => {
  return expectInvalid(
    "/items/7?limit=101"
  );
});

// Test 7: Missing required field

test("Rejects a missing name", () => {
  return expectInvalid("/items/7", {
    weight: 5,
  });
});

// Test 8: Empty name

test("Rejects a blank name", () => {
  return expectInvalid("/items/7", {
    ...validBody,
    name: "   ",
  });
});

// Test 9: Invalid numeric value

test("Rejects zero weight", () => {
  return expectInvalid("/items/7", {
    ...validBody,
    weight: 0,
  });
});

// Test 10: Unexpected request field

test("Rejects an unexpected field", () => {
  return expectInvalid("/items/7", {
    ...validBody,
    extra: true,
  });
});