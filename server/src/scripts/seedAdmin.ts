import { text } from "node:stream/consumers";
import { hashPassword } from "better-auth/crypto";
import mongoose from "mongoose";

import connectDatabase from "../app/config/db.js";
import { seedAdminSchema } from "../app/modules/admin/admin.validation.js";

// Custom setup error
class SetupError extends Error {}

// Initial Admin creation
async function seedAdmin(): Promise<void> {
  // Prevent accidental direct execution
  if (process.stdin.isTTY) {
    throw new SetupError("Use the PowerShell setup prompt.");
  }

  // Read and validate Admin information
  const input = seedAdminSchema.safeParse(
    JSON.parse(await text(process.stdin))
  );

  if (!input.success) {
    const fields = input.error.issues.map(
      (issue) => issue.path[0] ?? "input"
    );

    throw new SetupError("Invalid fields: " + fields.join(", "));
  }

  const { name, email, phone, password } = input.data;

  // Hash password using Better Auth
  const passwordHash = await hashPassword(password);

  // Connect to MongoDB
  await connectDatabase();

  const db = mongoose.connection.db;

  if (!db) {
    throw new SetupError("Database unavailable.");
  }

  // MongoDB collections
  const users = db.collection("user");

  const accounts = db.collection("account");

  const setup = db.collection<{
    _id: string;
    createdAt: Date;
  }>("setup");

  // Ensure unique email addresses
  await users.createIndex(
    { email: 1 },
    {
      unique: true,
      name: "user_email_uidx",
    }
  );

  // Create all related records in one transaction
  await mongoose.connection.transaction(async (session) => {
    const now = new Date();

    // Check whether an Admin already exists
    const existingAdmin = await users.findOne(
      { role: "ADMIN" },
      { session }
    );

    if (existingAdmin) {
      throw new SetupError("An Admin already exists.");
    }

    // Check whether the email is already registered
    const existingUser = await users.findOne(
      { email },
      { session }
    );

    if (existingUser) {
      throw new SetupError("This email is already in use.");
    }

    // Prevent duplicate initial Admin creation
    await setup.insertOne(
      {
        _id: "initial-admin",
        createdAt: now,
      },
      { session }
    );

    // Create Admin user
    const { insertedId } = await users.insertOne(
      {
        name,
        email,
        phone,
        role: "ADMIN",
        isActive: true,
        emailVerified: false,
        createdAt: now,
        updatedAt: now,
      },
      { session }
    );

    // Create Better Auth credential account
    await accounts.insertOne(
      {
        userId: insertedId,
        accountId: insertedId.toHexString(),
        providerId: "credential",
        password: passwordHash,
        createdAt: now,
        updatedAt: now,
      },
      { session }
    );
  });

  console.log("Initial Admin created successfully.");
}

// Execute Admin setup
try {
  await seedAdmin();
} catch (error) {
  process.exitCode = 1;

  if (error instanceof SetupError) {
    console.error(error.message);
  } else if (error instanceof SyntaxError) {
    console.error("Invalid setup input.");
  } else if (error instanceof Error && "code" in error) {
    console.error("Admin setup failed. Error code:", error.code);
  } else {
    console.error("Admin setup failed. Check your database connection.");
  }
} finally {
  await mongoose.disconnect();
}