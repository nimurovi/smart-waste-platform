import { hashPassword, verifyPassword } from "better-auth/crypto";
import mongoose, { Types } from "mongoose";
import { authDatabase } from "../access/access.service.js";
import AppError from "../../errors/AppError.js";
import type { NewOperator, PasswordChange } from "../operators/operator.validation.js";

// Use the same credential format and unique index as seedAdmin. Never register
// through a browser sign-up flow, which would replace the Admin's session.
export async function provisionOperator(input: NewOperator) {
  const { name, email, phone, password } = input;
  const db = authDatabase();
  const users = db.collection("user");
  await users.createIndex({ email: 1 }, { unique: true, name: "user_email_uidx" });
  const hash = await hashPassword(password);
  return mongoose.connection.transaction(async (session) => {
    const now = new Date();
    const { insertedId } = await users.insertOne(
      {
        name,
        email,
        phone,
        role: "OPERATOR",
        isActive: true,
        emailVerified: false,
        mustChangePassword: true,
        createdAt: now,
        updatedAt: now,
      },
      { session },
    );
    await db.collection("account").insertOne(
      {
        userId: insertedId,
        accountId: insertedId.toHexString(),
        providerId: "credential",
        password: hash,
        createdAt: now,
        updatedAt: now,
      },
      { session },
    );
    return { id: insertedId.toHexString(), name, email, phone, isActive: true };
  });
}

export async function replaceTemporaryPassword(id: string, input: PasswordChange) {
  const db = authDatabase();
  const userId = new Types.ObjectId(id);
  const accounts = db.collection("account");
  const key = { userId, providerId: "credential" };
  const account = await accounts.findOne(key);
  if (
    !account ||
    typeof account.password !== "string" ||
    !(await verifyPassword({ hash: account.password, password: input.currentPassword }))
  ) {
    throw new AppError(400, "Check your temporary password.");
  }
  const password = await hashPassword(input.newPassword);
  await mongoose.connection.transaction(async (session) => {
    const updatedAt = new Date();
    const flag = await db.collection("user").updateOne(
      {
        _id: userId,
        role: "OPERATOR",
        mustChangePassword: true,
        isActive: true,
      },
      { $unset: { mustChangePassword: "" }, $set: { updatedAt } },
      { session },
    );
    if (!flag.matchedCount) throw new AppError(409, "Temporary password is no longer active.");
    const saved = await accounts.updateOne(
      { ...key, _id: account._id, password: account.password },
      { $set: { password, updatedAt } },
      { session },
    );
    if (!saved.matchedCount) throw new AppError(409, "Sign in again and retry.");
    await db.collection("session").deleteMany({ userId }, { session });
  });
}
