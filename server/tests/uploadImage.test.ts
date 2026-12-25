import assert from "node:assert/strict";
import { once } from "node:events";
import { after, before, test } from "node:test";

import express from "express";

import type {
  ErrorRequestHandler,
  RequestHandler,
} from "express";

import uploadImage from "../src/app/middlewares/uploadImage.js";

// Create temporary Express application

const app = express();

// Successful upload response

const success: RequestHandler = (req, res) => {
  res.json({
    size: req.file?.size ?? 0,
  });
};

// Test error handler

const failure: ErrorRequestHandler = (
  err,
  _req,
  res,
  _next
) => {
  res.sendStatus(err.statusCode ?? 500);
};

// Temporary test routes

app.post(
  "/required",
  uploadImage({ required: true }),
  success
);

app.post(
  "/optional",
  uploadImage(),
  success
);

app.use(failure);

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

// Generate test images

function image(base64: string, type: string) {
  return new Blob(
    [Buffer.from(base64, "base64")],
    { type }
  );
}

// Valid PNG image

const png = image(
  "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGMwmFGAFTEMLQkAaopOAQ/vHiQAAAAASUVORK5CYII=",
  "image/png"
);

// Valid JPEG image

const jpeg = image(
  "/9j/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACP/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVL//2Q==",
  "image/jpeg"
);

// Valid WebP image

const webp = image(
  "UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAUAmJaQAA3AA/vz0AAA=",
  "image/webp"
);

// Reusable upload testing function

async function check(
  status: number,
  files: Blob[],
  route = "/required",
  field = "image"
) {
  const form = new FormData();

  form.append(
    "description",
    "Test upload"
  );

  for (const file of files) {
    form.append(
      field,
      file,
      "test." + file.type.split("/")[1]
    );
  }

  const response = await fetch(url + route, {
    method: "POST",
    body: form,
  });

  const body = await response.text();

  assert.equal(
    response.status,
    status,
    body
  );

  if (status === 200) {
    assert.equal(
      JSON.parse(body).size,
      files[0]?.size ?? 0
    );
  }
}

// Test 1: Accept PNG

test("Accepts PNG", () => {
  return check(200, [png]);
});

// Test 2: Accept JPEG

test("Accepts JPEG", () => {
  return check(200, [jpeg]);
});

// Test 3: Accept WebP

test("Accepts WebP", () => {
  return check(200, [webp]);
});

// Test 4: Missing required image

test("Rejects missing required image", () => {
  return check(400, []);
});

// Test 5: Missing optional image

test("Allows missing optional image", () => {
  return check(200, [], "/optional");
});

// Test 6: Multiple images

test("Rejects two images", () => {
  return check(400, [png, jpeg]);
});

// Test 7: Incorrect field name

test("Rejects wrong field name", () => {
  return check(
    400,
    [png],
    "/required",
    "photo"
  );
});

// Test 8: Unsupported file type

test("Rejects unsupported file type", () => {
  return check(415, [
    new Blob(["hello"], {
      type: "text/plain",
    }),
  ]);
});

// Test 9: Mismatched image type

test("Rejects PNG labelled as JPEG", () => {
  return check(415, [
    new Blob([png], {
      type: "image/jpeg",
    }),
  ]);
});

// Test 10: Empty image

test("Rejects empty image", () => {
  return check(415, [
    new Blob([], {
      type: "image/png",
    }),
  ]);
});

// Generate image data for file size testing

function paddedPng(size: number) {
  return new Blob(
    [
      png,
      new Uint8Array(size - png.size),
    ],
    {
      type: png.type,
    }
  );
}

const limit = 5 * 1024 * 1024;

// Test 11: Exactly 5 MiB

test("Accepts exactly 5 MiB", () => {
  return check(200, [
    paddedPng(limit),
  ]);
});

// Test 12: Exceeds 5 MiB

test("Rejects 5 MiB plus one byte", () => {
  return check(413, [
    paddedPng(limit + 1),
  ]);
});