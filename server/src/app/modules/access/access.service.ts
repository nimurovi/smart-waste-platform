import mongoose from "mongoose";
import { z } from "zod";
import AppError from "../../errors/AppError.js";
import { userRoles, type Auth } from "../auth/auth.js";

const id = z.string().regex(/^[0-9a-f]{24}$/i);
const claims = z.object({
  sub: id,
  sid: id,
  iat: z.number().int(),
  exp: z.number().int(),
});

export const unauthenticated = () =>
  new AppError(401, "Please sign in again.");

export function authDatabase() {
  const db = mongoose.connection.db;
  if (!db || mongoose.connection.readyState !== 1) {
    throw new AppError(503, "Account service unavailable.");
  }
  return db;
}

export async function identify(auth: Auth, token: string) {
  // Use the same Better Auth instance that issued this token. The plugin
  // verifies the signature, issuer, audience and expiration with its stored keys.
  const { payload } = await auth.api.verifyJWT({ body: { token } });
  const parsed = claims.safeParse(payload);
  if (!parsed.success) throw unauthenticated();

  const { sub, sid, iat, exp } = parsed.data;
  const now = Math.floor(Date.now() / 1000);
  if (iat > now + 5 || exp <= now || exp <= iat || exp - iat > 300) {
    throw unauthenticated();
  }

  // Better Auth MongoDB uses ObjectIds internally and strings in its public API.
  const db = authDatabase();
  const userId = new mongoose.Types.ObjectId(sub);
  const sessionId = new mongoose.Types.ObjectId(sid);
  const session = await db.collection("session").findOne(
    { _id: sessionId, userId, expiresAt: { $gt: new Date() } },
    { projection: { _id: 1 } }
  );
  if (!session) throw unauthenticated();

  const user = await db.collection("user").findOne(
    { _id: userId },
    { projection: { role: 1, isActive: 1, name: 1, email: 1, phone: 1, mustChangePassword: 1, "customerPhoto.version": 1 } }
  );
  if (!user) throw unauthenticated();
  const role = z.enum(userRoles).safeParse(user.role);
  if (user.isActive !== true || !role.success) {
    throw new AppError(403, "This account does not have access.");
  }
  return {
    id: userId.toHexString(),
    role: role.data,
    ...(role.data === "OPERATOR" && user.mustChangePassword === true ? { mustChangePassword: true } : {}),
    ...(role.data === "CUSTOMER" && z.uuidv4().safeParse(user.customerPhoto?.version).success
      ? { photoVersion: String(user.customerPhoto.version) }
      : {}),
    name: String(user.name),
    email: String(user.email),
    phone: typeof user.phone === "string" ? user.phone : "",
  };
}

export type Principal = Awaited<ReturnType<typeof identify>>;
