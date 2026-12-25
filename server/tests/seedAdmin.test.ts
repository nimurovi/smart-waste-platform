import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";

import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import mongoose from "mongoose";

import type { Auth } from "../src/app/modules/auth/auth.js";

const origin = "http://localhost:3000";
const baseURL = "http://localhost:5000";
const seedPath = fileURLToPath(new URL("../src/scripts/seedAdmin.ts", import.meta.url));

let replica: MongoMemoryReplSet | undefined;
let workingDirectory: string | undefined;

before(async () => {
  // The child runs outside the project so dotenv cannot read server/.env.
  workingDirectory = await mkdtemp(join(tmpdir(), "smart-waste-admin-"));
  replica = await MongoMemoryReplSet.create({
    replSet: { count: 1, ip: "127.0.0.1" },
  });
});

after(async () => {
  try {
    await replica?.stop();
  } finally {
    if (workingDirectory) {
      await rm(workingDirectory, { recursive: true, force: true });
    }
  }
});

function adminInput(email = "admin@example.test") {
  return {
    name: "Test Admin",
    email,
    phone: "01234567890",
    password: randomBytes(16).toString("hex"),
  };
}

type AdminInput = ReturnType<typeof adminInput>;

function checkTarget(uri: string | undefined, name: string) {
  if (!replica || !uri || uri !== replica.getUri(name)) {
    throw new Error("Refusing to use an unknown database.");
  }

  const url = new URL(uri);
  if (
    url.protocol !== "mongodb:" ||
    url.hostname !== "127.0.0.1" ||
    !url.port || url.username || url.password ||
    url.pathname !== "/" + name ||
    !/^admin_test_[a-f0-9]{16}$/.test(name)
  ) {
    throw new Error("Refusing to use a non-test database.");
  }
}

// Each top-level test uses its own database. No existing records are cleared.
async function fixture(t: TestContext, rejectCredentialWrite = false) {
  assert.ok(replica);
  const name = "admin_test_" + randomBytes(8).toString("hex");
  const uri = replica.getUri(name);
  checkTarget(uri, name);

  const settings = {
    NODE_ENV: "test",
    PORT: "5000",
    DATABASE_URL: uri,
    CLIENT_URL: origin,
    BETTER_AUTH_URL: baseURL,
    BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
    CLOUDINARY_CLOUD_NAME: "test",
    CLOUDINARY_API_KEY: "test",
    CLOUDINARY_API_SECRET: "test",
  };

  // Set these before importing the application configuration.
  Object.assign(process.env, settings);

  // Disconnect only after this parent test and all its subtests finish.
  t.after(async () => {
    await mongoose.disconnect();
  });

  await mongoose.connect(uri);

  const db = mongoose.connection.db;

  assert.ok(db);
  assert.equal(db.databaseName, name);

  const users = await db.createCollection("user");

  const accounts = await db.createCollection(
    "account",
    rejectCredentialWrite
      ? {
          validator: {
            providerId: { $ne: "credential" },
          },
          validationAction: "error",
        }
      : {}
  );

  await db.createCollection("setup");

  const setup = db.collection<{
    _id: string;
    createdAt: Date;
  }>("setup");

  const sessions = db.collection("session");

  // Capture database records for comparison.
  async function snapshot() {
    return {
      users: await users.find({}).sort({ _id: 1 }).toArray(),
      accounts: await accounts.find({}).sort({ _id: 1 }).toArray(),
      setup: await setup.find({}).sort({ _id: 1 }).toArray(),
      sessions: await sessions.find({}).sort({ _id: 1 }).toArray(),
    };
  }

  // Execute the existing Admin seed script.
  async function seed(input: AdminInput) {
    assert.ok(workingDirectory);

    // Pass only test settings and the OS variables needed to start Node.
    const env: NodeJS.ProcessEnv = { ...settings };

    for (const key of [
      "SystemRoot",
      "WINDIR",
      "TEMP",
      "TMP",
      "TMPDIR",
      "PATH",
    ]) {
      const value = process.env[key];

      if (value !== undefined) {
        env[key] = value;
      }
    }

    // Verify the database again before starting the seed process.
    checkTarget(env.DATABASE_URL, name);

    const child = spawn(
      process.execPath,
      ["--import", import.meta.resolve("tsx"), seedPath],
      {
        cwd: workingDirectory,
        env,
        windowsHide: true,
        timeout: 60_000,
      }
    );

    let stdout = "";
    let stderr = "";

    child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
      stdout += chunk;
    });

    child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
      stderr += chunk;
    });

    const code = await new Promise<number>((resolve, reject) => {
      child.once("error", reject);

      child.stdin.once("error", reject);

      child.once("close", (exitCode) => {
        if (exitCode === null) {
          reject(new Error("Admin seed stopped or timed out."));
        } else {
          resolve(exitCode);
        }
      });

      // Send temporary Admin information through standard input.
      child.stdin.end(JSON.stringify(input));
    });

    // Check captured output without exposing private information.
    const output = stdout + "\n" + stderr;

    const forbidden = [
      input.password,
      input.email,
      input.email.trim().toLowerCase(),
      input.phone,
      settings.BETTER_AUTH_SECRET,
      uri,
    ];

    for (const account of await accounts.find({}).toArray()) {
      if (typeof account.password === "string") {
        forbidden.push(account.password);
      }
    }

    assert.ok(
      forbidden.every((value) => !value || !output.includes(value)),
      "The seed exposed private data in its output."
    );

    return {
      code,
      created: stdout.includes("Initial Admin created successfully."),
      hasError: (message: string) => stderr.includes(message),
    };
  }

  return {
    users,
    accounts,
    setup,
    sessions,
    snapshot,
    seed,
  };
}

type Fixture = Awaited<ReturnType<typeof fixture>>;

type SeedResult = Awaited<ReturnType<Fixture["seed"]>>;

// Verify successful Admin creation.
function expectSuccess(result: SeedResult) {
  assert.equal(
    result.code,
    0,
    "The seed process should exit successfully."
  );

  assert.ok(
    result.created,
    "Missing Admin creation confirmation."
  );
}

// Verify expected Admin creation failure.
function expectFailure(result: SeedResult, message: string) {
  assert.equal(result.code, 1);

  assert.equal(result.created, false);

  assert.ok(
    result.hasError(message),
    "Expected seed error: " + message
  );
}

// Verify the Admin database records.
async function checkAdmin(db: Fixture, input: AdminInput) {
  const records = await db.snapshot();

  assert.equal(records.users.length, 1);
  assert.equal(records.accounts.length, 1);
  assert.equal(records.setup.length, 1);
  assert.equal(records.sessions.length, 0);

  assert.equal(
    records.setup[0]?._id,
    "initial-admin"
  );

  const user = records.users[0];

  const account = records.accounts[0];

  assert.ok(user && account);

  // Verify Admin information.
  assert.equal(user.name, input.name);

  assert.equal(
    user.email,
    input.email.trim().toLowerCase()
  );

  assert.equal(user.phone, input.phone);

  assert.equal(user.role, "ADMIN");

  assert.equal(user.isActive, true);

  assert.equal(user.emailVerified, false);

  // Passwords must not be stored in the user collection.
  assert.ok(
    !("password" in user) && !("passwordHash" in user)
  );

  const id = user._id.toHexString();

  // Verify Better Auth credential account.
  assert.equal(account.providerId, "credential");

  assert.ok(user._id.equals(account.userId));

  assert.equal(account.accountId, id);

  assert.ok(
    typeof account.password === "string" &&
      account.password.length > 0
  );

  assert.ok(
    account.password !== input.password,
    "Password was stored as plain text."
  );

  return id;
}

// Reusable authentication POST request.
function post(
  auth: Auth,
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

// Retrieve the authenticated session.
async function getSession(auth: Auth, cookie: string) {
  const response = await auth.handler(
    new Request(
      baseURL + "/api/auth/get-session",
      {
        headers: {
          origin,
          Cookie: cookie,
        },
      }
    )
  );

  assert.equal(response.status, 200);

  return (await response.json()) as
    | Auth["$Infer"]["Session"]
    | null;
}

// Test 1: Successful initial Admin creation.
test(
  "Initial setup creates one active Admin, one credential and one marker",
  async (t) => {
    const db = await fixture(t);

    const input = adminInput("  Admin@Example.test  ");

    expectSuccess(await db.seed(input));

    await checkAdmin(db, input);
  }
);

// Test 2: Admin authentication.
test(
  "Seeded Admin authenticates through Better Auth",
  async (t) => {
    const db = await fixture(t);

    const input = adminInput();

    expectSuccess(await db.seed(input));

    const id = await checkAdmin(db, input);

    // Load authentication after connecting to the test database.
    const { default: createAuth } = await import(
      "../src/app/modules/auth/auth.js"
    );

    const auth = createAuth();

    await auth.$context;

    // Test 2.1: Incorrect Admin password.
    await t.test(
      "A wrong password creates no session",
      async () => {
        const response = await post(
          auth,
          "sign-in/email",
          {
            email: input.email,
            password: input.password + "wrong",
          }
        );

        assert.equal(response.status, 401);

        assert.equal(
          await db.sessions.countDocuments(),
          0
        );
      }
    );

    // Test 2.2: Successful Admin login and logout.
    await t.test(
      "Login identifies the active Admin and logout invalidates the session",
      async () => {
        const response = await post(
          auth,
          "sign-in/email",
          {
            email: input.email,
            password: input.password,
          }
        );

        assert.equal(response.status, 200);

        const cookie = response.headers
          .get("set-cookie")
          ?.split(";")[0];

        assert.ok(
          cookie,
          "Expected a login cookie."
        );

        assert.equal(
          await db.sessions.countDocuments(),
          1
        );

        const current = await getSession(auth, cookie);

        assert.ok(current);

        // Verify authenticated Admin identity.
        assert.equal(current.user.id, id);

        assert.equal(
          current.user.email,
          input.email
        );

        assert.equal(
          current.user.role,
          "ADMIN"
        );

        assert.equal(
          current.user.isActive,
          true
        );

        assert.equal(
          current.session.userId,
          id
        );

        // Logout Admin.
        const logout = await post(
          auth,
          "sign-out",
          {},
          cookie
        );

        assert.equal(logout.status, 200);

        // Verify session removal.
        assert.equal(
          await db.sessions.countDocuments(),
          0
        );

        assert.ok(
          (await getSession(auth, cookie)) === null
        );
      }
    );
  }
);

// Test 3: Reject invalid Admin information.
test(
  "Invalid Admin input leaves the database unchanged",
  async (t) => {
    const db = await fixture(t);

    const before = await db.snapshot();

    const input = adminInput();

    const invalid = [
      {
        ...input,
        password: input.password.slice(0, 14),
      },
      {
        ...input,
        password: randomBytes(65).toString("hex"),
      },
      {
        ...input,
        phone: "123456",
      },
      {
        ...input,
        role: "ADMIN",
      },
    ];

    for (const data of invalid) {
      expectFailure(
        await db.seed(data),
        "Invalid fields:"
      );

      assert.ok(
        isDeepStrictEqual(
          await db.snapshot(),
          before
        ),
        "Invalid input changed data."
      );
    }
  }
);

// Test 4: Prevent Customer promotion through Admin setup.
test(
  "An existing Customer cannot be promoted by the seed",
  async (t) => {
    const db = await fixture(t);

    const input = adminInput("customer@example.test");

    await db.users.insertOne({
      name: "Existing Customer",
      email: input.email,
      phone: "01234567891",
      role: "CUSTOMER",
      isActive: true,
      emailVerified: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const before = await db.snapshot();

    expectFailure(
      await db.seed(input),
      "This email is already in use."
    );

    assert.ok(
      isDeepStrictEqual(
        await db.snapshot(),
        before
      ),
      "Customer data changed."
    );
  }
);

// Test 5: Prevent duplicate Admin creation.
test(
  "Repeated setup preserves the original Admin and credential",
  async (t) => {
    const db = await fixture(t);

    const original = adminInput();

    expectSuccess(await db.seed(original));

    await checkAdmin(db, original);

    const before = await db.snapshot();

    expectFailure(
      await db.seed(
        adminInput("second@example.test")
      ),
      "An Admin already exists."
    );

    assert.ok(
      isDeepStrictEqual(
        await db.snapshot(),
        before
      ),
      "Repeated setup changed data."
    );
  }
);

// Test 6: Concurrent Admin creation attempts.
test(
  "Concurrent setup attempts create exactly one complete Admin",
  async (t) => {
    const db = await fixture(t);

    const first = adminInput("first@example.test");

    const second = adminInput("second@example.test");

    const [a, b] = await Promise.all([
      db.seed(first),
      db.seed(second),
    ]);

    // Exactly one process must succeed.
    assert.deepEqual(
      [a.code, b.code].sort(),
      [0, 1]
    );

    const winner = a.code === 0 ? a : b;

    const loser = a.code === 0 ? b : a;

    expectSuccess(winner);

    assert.equal(loser.created, false);

    assert.ok(
      loser.hasError("An Admin already exists.") ||
        loser.hasError(
          "Admin setup failed. Error code: 11000"
        ),
      "Expected the other attempt to be refused by the Admin or uniqueness check."
    );

    await checkAdmin(
      db,
      a.code === 0 ? first : second
    );
  }
);

// Test 7: Transaction rollback.
test(
  "A failed credential write rolls back both the user and setup marker",
  async (t) => {
    // Only this temporary account collection rejects credential documents.
    const db = await fixture(t, true);

    const before = await db.snapshot();

    expectFailure(
      await db.seed(adminInput()),
      "Admin setup failed. Error code: 121"
    );

    assert.ok(
      isDeepStrictEqual(
        await db.snapshot(),
        before
      ),
      "Rollback left partial data."
    );
  }
);