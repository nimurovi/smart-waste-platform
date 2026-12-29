// Explicit opt-in only. Run from server with node --import tsx tests/first-customer.mjs --fixture or --google.
// Uses the application's own Better Auth instance, access middleware and a fresh loopback replica set.
import { randomBytes, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { once } from "node:events";

const mode = process.argv[2];
if (!["--fixture", "--google"].includes(mode)) throw new Error("Select --fixture or --google");
const live = mode === "--google";
const require = createRequire(resolve("package.json"));
const load = (name) => import(pathToFileURL(resolve("src", name + ".ts")).href);
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server-core");
const express = require("express");
const report = (msg) => console.log("[SW357] " + msg);
let stage = "startup",
  repl,
  server,
  timer,
  origin,
  db,
  auth,
  base;
const nonce = randomBytes(18).toString("hex");
const path = "/step357/" + nonce;
const callback = "/api/auth/callback/google";
const timeout = live ? 300000 : 45000;
let complete = false;
function check(condition) {
  if (!condition) throw new Error("Check failed");
}
function completeRun(ok) {
  if (!complete) {
    complete = true;
    resolveResult(ok);
  }
}
let resolveResult;
const result = new Promise((resolve) => {
  resolveResult = resolve;
});
function interrupt() {
  stage = "cancelled";
  completeRun(false);
}
process.on("SIGINT", interrupt);
process.on("SIGTERM", interrupt);

async function initialize() {
  stage = "temporary database";
  Object.assign(process.env, {
    NODE_ENV: "development",
    BETTER_AUTH_SECRET: randomBytes(36).toString("hex"),
    CLOUDINARY_CLOUD_NAME: "test",
    CLOUDINARY_API_KEY: "test",
    CLOUDINARY_API_SECRET: "test",
    DATABASE_URL: "mongodb://127.0.0.1:1/unused",
    RUN_CLOUDINARY_TESTS: "0",
    BETTER_AUTH_TELEMETRY: "0",
  });
  if (!live)
    Object.assign(process.env, {
      GOOGLE_CLIENT_ID: "isolated.apps.googleusercontent.com",
      GOOGLE_CLIENT_SECRET: randomUUID(),
    });
  repl = await MongoMemoryReplSet.create({ replSet: { count: 1, ip: "127.0.0.1" } });
  const uri = repl.getUri("first_customer_" + nonce);
  check(/^mongodb:\/\/127\.0\.0\.1:\d+\/first_customer_[a-f0-9]+(?:\?|$)/.test(uri));
  process.env.DATABASE_URL = uri;
  await mongoose.connect(uri);
  db = mongoose.connection.db;
  for (const c of ["user", "account", "session"])
    check((await db.collection(c).countDocuments({})) === 0);
  stage = live ? "localhost port 5000 (stop the development backend first)" : "loopback port";
  const local = express();
  local.disable("x-powered-by");
  let ready = false;
  local.use((req, res, next) => {
    res.set({
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    });
    if (
      !ready ||
      !["localhost:" + server.address().port, "127.0.0.1:" + server.address().port].includes(
        req.headers.host,
      )
    )
      return res.sendStatus(404);
    next();
  });
  server = local.listen(live ? 5000 : 0, "127.0.0.1");
  await once(server, "listening");
  const port = server.address().port;
  origin = "http://localhost:" + port;
  base = "http://127.0.0.1:" + port;
  Object.assign(process.env, { PORT: String(port), BETTER_AUTH_URL: origin, CLIENT_URL: origin });
  stage = "local Google configuration";
  const app = (await load("app")).default;
  auth = (await load("app/modules/auth/auth")).default();
  const context = await auth.$context;
  const google = context.socialProviders.find((p) => p.id === "google");
  check(google);
  // No live credentials or provider traffic in the automated fixture.
  if (!live) {
    const subject = randomUUID();
    const profile = {
      sub: subject,
      name: "Fixture Customer",
      email: subject + "@example.test",
      email_verified: true,
    };
    const code = randomUUID();
    google.validateAuthorizationCode = async (request) => {
      check(
        request.code === code && request.codeVerifier && request.redirectURI === origin + callback,
      );
      return { accessToken: randomUUID() };
    };
    google.getUserInfo = async () => ({
      user: { id: subject, name: profile.name, email: profile.email, emailVerified: true },
      data: profile,
    });
    fixtureCode = code;
  }
  (await load("app/modules/auth/auth.route")).default(auth);
  (await load("app/modules/access/access.route")).registerAccessRoutes(auth);
  // Only allow the callback and the exact read-only API paths the test needs.
  const apiPaths = [
    "/api/v1/me",
    "/api/v1/dashboards/customer",
    "/api/v1/dashboards/admin",
    "/api/v1/dashboards/operator",
  ];
  local.use((req, res, next) => {
    if (req.method === "GET" && (req.path === callback || apiPaths.includes(req.path)))
      return app(req, res);
    next();
  });
  let started = false;
  local.get(path, async (req, res) => {
    if (started || complete) return res.sendStatus(410);
    started = true;
    stage = "Google sign-in start";
    const response = await auth.api.signInSocial({
      body: {
        provider: "google",
        callbackURL: origin + path + "/returning",
        newUserCallbackURL: origin + path + "/created",
        errorCallbackURL: origin + path + "/failed",
        disableRedirect: true,
      },
      headers: new Headers({ origin }),
      asResponse: true,
    });
    check(response.ok);
    const url = new URL((await response.json()).url);
    check(
      url.origin === "https://accounts.google.com" &&
        url.searchParams.get("redirect_uri") === origin + callback,
    );
    const cookies = response.headers.getSetCookie();
    check(cookies.length > 0);
    res.setHeader("Set-Cookie", cookies);
    stage = "Google approval or callback";
    res.redirect(302, url.href);
  });
  local.get([path + "/returning", path + "/failed", "/api/auth/error"], (_req, res) => {
    res.status(400).send("Verification did not complete. Return to PowerShell.");
    stage = "Google did not finish a new registration";
    completeRun(false);
  });
  local.get(path + "/created", async (req, res) => {
    check(started);
    stage = "new session";
    const headers = new Headers({ cookie: req.headers.cookie || "", origin });
    const current = await auth.api.getSession({ headers });
    check(current?.user?.id && current.user.role === "CUSTOMER" && current.user.isActive === true);
    const id = new mongoose.Types.ObjectId(current.user.id);
    stage = "new Google account and Customer defaults";
    const users = db.collection("user"),
      accounts = db.collection("account");
    check((await users.countDocuments({})) === 1 && (await accounts.countDocuments({})) === 1);
    check(
      (await users.countDocuments({
        _id: id,
        isActive: true,
        role: "CUSTOMER",
        emailVerified: true,
      })) === 1,
    );
    check((await accounts.countDocuments({ userId: id, providerId: "google" })) === 1);
    const { token } = await auth.api.getToken({ headers });
    check(token);
    async function read(route, status) {
      const r = await fetch(base + "/api/v1" + route, {
        headers: { Authorization: "Bearer " + token },
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
      check(r.status === status);
      if (status === 200) return (await r.json()).data;
      await r.body?.cancel();
    }
    stage = "role and dashboard isolation";
    const viewer = await read("/me", 200);
    check(
      viewer.id === current.user.id && viewer.role === "CUSTOMER" && !viewer.mustChangePassword,
    );
    await read("/dashboards/customer", 200);
    await read("/dashboards/operator", 403);
    await read("/dashboards/admin", 403);
    stage = "logout and session revocation";
    const out = await auth.api.signOut({ headers, asResponse: true });
    check(out.ok);
    const cleared = out.headers.getSetCookie();
    if (cleared.length) res.setHeader("Set-Cookie", cleared);
    await read("/me", 401);
    res.send(
      "Customer registration and access checks passed. Close this window and return to PowerShell.",
    );
    completeRun(true);
  });
  local.use((_error, _req, res, _next) => {
    if (!res.headersSent) res.status(500).send("Verification failed. Return to PowerShell.");
    completeRun(false);
  });
  ready = true;
}
let fixtureCode;
function cookies(r) {
  return r.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
}
async function simulate() {
  const start = await fetch(base + path, { redirect: "manual" });
  check(start.status === 302);
  const target = new URL(start.headers.get("location"));
  const state = target.searchParams.get("state");
  check(state);
  const cb = new URL(base + callback);
  cb.searchParams.set("state", state);
  cb.searchParams.set("code", fixtureCode);
  const response = await fetch(cb, { redirect: "manual", headers: { cookie: cookies(start) } });
  check(response.status === 302 && response.headers.get("location") === origin + path + "/created");
  const done = await fetch(base + path + "/created", {
    headers: { cookie: cookies(response) },
    redirect: "manual",
  });
  check(done.ok);
}
let passed = false;
try {
  await initialize();
  timer = setTimeout(() => {
    stage = "sign-in timeout";
    completeRun(false);
  }, timeout);
  if (live) {
    report("Open this one-time address in a private browser window on this PC. Do not share it.");
    report(origin + path);
  } else await simulate();
  passed = await result;
} catch {
  passed = false;
} finally {
  clearTimeout(timer);
  server?.closeAllConnections();
  server?.close();
  try {
    await mongoose.disconnect();
    if (repl) await repl.stop();
  } catch {
    passed = false;
    stage = "temporary database cleanup";
  }
}
if (!passed) {
  report("FAIL " + stage);
  process.exitCode = 1;
} else report(live ? "GOOGLE PASS" : "FIXTURE PASS");
