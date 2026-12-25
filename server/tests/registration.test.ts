import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { after, before, test } from "node:test";

import { MongoMemoryReplSet } from "mongodb-memory-server-core";

import mongoose from "mongoose";

import type { Auth } from "../src/app/modules/auth/auth.js";

// Temporary database and authentication instance

let db: MongoMemoryReplSet | undefined;

let auth: Auth;

// Testing configuration

const origin = "http://localhost:3000";

const baseURL = "http://localhost:5000";

// Initialize temporary database

before(async () => {
  db = await MongoMemoryReplSet.create({
    replSet: {
      count: 1,
    },
  });

  const uri = db.getUri("registration_test");

  // Isolated testing environment

  Object.assign(process.env, {
    NODE_ENV: "test",

    DATABASE_URL: uri,

    CLIENT_URL: origin,

    BETTER_AUTH_URL: baseURL,

    BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),

    CLOUDINARY_CLOUD_NAME: "test",

    CLOUDINARY_API_KEY: "test",

    CLOUDINARY_API_SECRET: "test",
  });

  // Connect to temporary MongoDB

  await mongoose.connect(uri);

  // Load authentication configuration

  const { default: createAuth } = await import(
    "../src/app/modules/auth/auth.js"
  );

  auth = createAuth();

  await auth.$context;
});

// Close temporary database after testing

after(async () => {
  try {
    await mongoose.disconnect();
  } finally {
    await db?.stop();
  }
});

// Reusable authentication request function

function post(
  path: string,
  body: object,
  cookie?: string
) {
  const headers = new Headers({
    "Content-Type": "application/json",
    origin,
  });

  if (cookie) {
    headers.set("Cookie", cookie);
  }

  return auth.handler(
    new Request(
      baseURL + "/api/auth/" + path,
      {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      }
    )
  );
}

// Reusable customer registration function

function register(
  email: string,
  extra: object = {}
) {
  return post("sign-up/email", {
    name: "Test Customer",

    email,

    phone: "01234567890",

    password: randomBytes(16).toString("hex"),

    ...extra,
  });
}

// Access temporary user collection

const users = () =>
  mongoose.connection.collection("user");

// Test 1: Prevent duplicate email registration

test("Duplicate email creates only one user", async () => {
  const email = "duplicate@example.test";

  const firstRegistration = await register(email);

  assert.equal(firstRegistration.status, 200);

  const secondRegistration = await register(email);

  assert.equal(secondRegistration.status, 422);

  const totalUsers = await users().countDocuments({
    email,
  });

  assert.equal(totalUsers, 1);
});

// Test 2 and 3: Prevent unauthorized role selection

for (const role of ["ADMIN", "OPERATOR"]) {
  test(
    "Requesting " + role + " creates an active CUSTOMER",

    async () => {
      const email =
        role.toLowerCase() + "@example.test";

      const response = await register(email, {
        role,

        isActive: false,
      });

      assert.equal(response.status, 200);

      // Verify actual database record

      const user = await users().findOne({
        email,
      });

      assert.equal(user?.role, "CUSTOMER");

      assert.equal(user?.isActive, true);
    }
  );
}

// Test 4: Prevent self-role modification

test("A signed-in Customer cannot change their own role", async () => {
  const email = "profile@example.test";

  // Register Customer

  const signup = await register(email);

  assert.equal(signup.status, 200);

  // Retrieve authentication cookie

  const cookie = signup.headers
    .get("set-cookie")
    ?.split(";")[0];

  assert.ok(cookie);

  // Verify normal profile updates are allowed

  const edit = await post(
    "update-user",
    {
      name: "Updated Name",
    },
    cookie
  );

  assert.equal(edit.status, 200);

  // Attempt unauthorized role change

  const change = await post(
    "update-user",
    {
      role: "ADMIN",
    },
    cookie
  );

  assert.equal(change.status, 400);

  // Verify saved user information

  const user = await users().findOne({
    email,
  });

  assert.equal(user?.name, "Updated Name");

  assert.equal(user?.role, "CUSTOMER");
});