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

const email = "customer@example.test";

const password = randomBytes(16).toString("hex");

// Initialize temporary database

before(async () => {
  db = await MongoMemoryReplSet.create({
    replSet: {
      count: 1,
    },
  });

  const uri = db.getUri("login_logout_test");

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

  // Register temporary Customer

  const signup = await post("sign-up/email", {
    name: "Test Customer",

    email,

    password,

    phone: "01234567890",
  });

  assert.equal(signup.status, 200);
});

// Close temporary database after testing

after(async () => {
  try {
    await mongoose.disconnect();
  } finally {
    await db?.stop();
  }
});

// Reusable POST request function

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

// Reusable login function

async function login() {
  const response = await post("sign-in/email", {
    email,
    password,
  });

  assert.equal(response.status, 200);

  // Retrieve authentication cookie

  const cookie = response.headers
    .get("set-cookie")
    ?.split(";")[0];

  assert.ok(
    cookie,
    "Expected a login cookie"
  );

  return cookie;
}

// Reusable session verification function

async function getSession(cookie?: string) {
  const headers = new Headers({
    origin,
  });

  if (cookie) {
    headers.set("Cookie", cookie);
  }

  const response = await auth.handler(
    new Request(
      baseURL + "/api/auth/get-session",
      { headers }
    )
  );

  assert.equal(response.status, 200);

  return await response.json() as
    | Auth["$Infer"]["Session"]
    | null;
}

// Access temporary session collection

const sessions = () =>
  mongoose.connection.collection("session");

// Test 1: Successful Customer login

test("Valid login creates a new session", async () => {
  const count = await sessions().countDocuments();

  await login();

  assert.equal(
    await sessions().countDocuments(),
    count + 1
  );
});

// Test 2: Incorrect password

test("Wrong password creates no session", async () => {
  const count = await sessions().countDocuments();

  const response = await post("sign-in/email", {
    email,
    password: password + "wrong",
  });

  assert.equal(response.status, 401);

  assert.equal(
    await sessions().countDocuments(),
    count
  );
});

// Test 3: Unregistered email

test("Unknown email creates no session", async () => {
  const count = await sessions().countDocuments();

  const response = await post("sign-in/email", {
    email: "unknown@example.test",
    password,
  });

  assert.equal(response.status, 401);

  assert.equal(
    await sessions().countDocuments(),
    count
  );
});

// Test 4: Unauthenticated request

test("No cookie means no session", async () => {
  const current = await getSession();

  assert.ok(current === null);
});

// Test 5: Verify authenticated Customer

test("Session belongs to the correct Customer", async () => {
  const cookie = await login();

  const current = await getSession(cookie);

  assert.ok(current);

  assert.equal(
    current.user.email,
    email
  );

  assert.equal(
    current.user.role,
    "CUSTOMER"
  );

  assert.equal(
    current.session.userId,
    current.user.id
  );
});

// Test 6: Logout and server-side session removal

test("Logout removes the session and invalidates its cookie", async () => {
  const cookie = await login();

  const current = await getSession(cookie);

  assert.ok(current);

  const filter = {
    _id: new mongoose.Types.ObjectId(
      current.session.id
    ),
  };

  // Verify session exists before logout

  assert.equal(
    await sessions().countDocuments(filter),
    1
  );

  // Logout Customer

  const response = await post(
    "sign-out",
    {},
    cookie
  );

  assert.equal(response.status, 200);

  // Verify database session was removed

  assert.equal(
    await sessions().countDocuments(filter),
    0
  );

  // Verify previous cookie no longer works

  const afterLogout = await getSession(cookie);

  assert.ok(afterLogout === null);
});

// Test 7: Independent session management

test("Logout leaves a second session active", async () => {
  // Create two independent login sessions

  const first = await login();

  const second = await login();

  // Logout from first session

  const response = await post(
    "sign-out",
    {},
    first
  );

  assert.equal(response.status, 200);

  // First session should be invalid

  assert.ok(
    (await getSession(first)) === null
  );

  // Second session should remain active

  assert.equal(
    (await getSession(second))?.user.email,
    email
  );
});