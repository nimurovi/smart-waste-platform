import assert from "node:assert/strict";
import { Writable } from "node:stream";
import { test, type TestContext } from "node:test";
import mongoose from "mongoose";

type Account = { token: string; id: string };
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

function image(mime = "image/png", bytes: Uint8Array = png) {
  const data = new FormData();
  data.set("image", new Blob([Uint8Array.from(bytes)], { type: mime }), "photo.png");
  return data;
}

async function storage(t: TestContext) {
  const cloud = (await import("../src/app/config/cloudinary.js")).default;
  const state = {
    uploads: [] as string[],
    removed: [] as string[],
    failUpload: false,
    failCleanup: false,
    onUpload: async () => {},
  };
  t.mock.method(
    cloud.uploader,
    "upload_stream",
    (
      options: { type: string; public_id: string; overwrite: boolean },
      callback: (error: Error | null, asset?: object) => void,
    ) => {
      assert.equal(options.type, "authenticated");
      assert.equal(options.overwrite, false);
      const id = options.public_id;
      assert.match(id, /^smart-waste\/customer-profiles\//);
      state.uploads.push(id);
      return new Writable({
        write(_part, _enc, done) {
          done();
        },
        final(done) {
          state.onUpload().then(() => {
            if (state.failUpload) callback(new Error("offline"));
            else callback(null, { public_id: id, secure_url: "https://example.invalid/secret" });
            done();
          }, done);
        },
      });
    },
  );
  t.mock.method(
    cloud.uploader,
    "destroy",
    async (id: string, options: { type: string; invalidate: boolean }) => {
      assert.equal(options.type, "authenticated");
      assert.equal(options.invalidate, true);
      state.removed.push(id);
      if (state.failCleanup) throw new Error("offline");
      return { result: "ok" };
    },
  );
  return state;
}

// Use the access suite's real session and JWT flow, with a fresh Customer per scenario.
export function customerPhotoCases(
  base: () => string,
  create: (role?: "ADMIN" | "OPERATOR") => Promise<Account>,
) {
  const call = (a: Account, method: string, version = a.id, data?: FormData) =>
    fetch(base() + "/api/v1/me/photo?version=" + version, {
      method,
      headers: { authorization: "Bearer " + a.token },
      ...(data ? { body: data } : {}),
    });
  const put = (a: Account, version = a.id, data = image()) => call(a, "PUT", version, data);
  const record = (a: Account) =>
    mongoose.connection.db!.collection("user").findOne({ _id: new mongoose.Types.ObjectId(a.id) });
  const me = async (a: Account) =>
    (
      await (
        await fetch(base() + "/api/v1/me", {
          headers: { authorization: "Bearer " + a.token },
        })
      ).json()
    ).data;

  test("Profile photos require a current Customer session before any file handling", async (t) => {
    const s = await storage(t);
    const people = [await create("ADMIN"), await create("OPERATOR")];
    for (const method of ["GET", "PUT", "DELETE"]) {
      assert.equal((await fetch(base() + "/api/v1/me/photo", { method })).status, 401);
      for (const a of people) assert.equal((await call(a, method)).status, 403);
    }
    const a = await create();
    await mongoose.connection
      .db!.collection("user")
      .updateOne({ _id: new mongoose.Types.ObjectId(a.id) }, { $set: { isActive: false } });
    assert.equal((await put(a)).status, 403);
    assert.deepEqual(s.uploads, []);
  });

  test("Profile upload rejects missing, extra, mismatched, oversized and unsupported files", async (t) => {
    const s = await storage(t);
    const a = await create();
    const extra = image();
    extra.set("publicId", "untrusted");
    const pair = image();
    pair.append("image", new Blob([png], { type: "image/png" }), "second.png");
    assert.equal((await put(a, a.id, new FormData())).status, 400);
    assert.equal((await put(a, a.id, extra)).status, 400);
    assert.equal((await put(a, a.id, pair)).status, 400);
    assert.equal((await put(a, a.id, image("image/gif"))).status, 415);
    assert.equal((await put(a, a.id, image("image/jpeg"))).status, 415);
    assert.equal((await put(a, a.id, image("image/png", new Uint8Array(5242881)))).status, 413);
    assert.equal((await put(a, a.id + "&userId=" + a.id)).status, 400);
    assert.deepEqual(s.uploads, []);
    assert.equal((await record(a))?.customerPhoto, undefined);
  });

  test("Owner reads a signed thumbnail without exposing asset identifiers, URLs or Google photos", async (t) => {
    const s = await storage(t);
    const a = await create(),
      b = await create();
    await mongoose.connection
      .db!.collection("user")
      .updateOne(
        { _id: new mongoose.Types.ObjectId(a.id) },
        { $set: { image: "https://example.invalid/oauth" } },
      );
    assert.equal((await call(a, "GET")).status, 404);
    assert.equal((await put(a)).status, 200);
    const account = await me(a);
    assert.equal(account.photoVersion, (await record(a))?.customerPhoto.version);
    assert.doesNotMatch(JSON.stringify(account), /cloudinary|publicId|customer-profiles|https:/);
    assert.equal((await me(b)).photoVersion, undefined);
    for (const method of ["GET", "PUT", "DELETE"]) {
      assert.equal((await call(b, method, account.photoVersion)).status, 409);
    }
    assert.equal((await call(b, "GET")).status, 404);
    const realFetch = globalThis.fetch;
    let delivered = "";
    const jpeg = Uint8Array.from([255, 216, 255, 224, 0, 0, 255, 217]);
    t.mock.method(globalThis, "fetch", async (url: string | URL, options?: RequestInit) => {
      if (String(url).startsWith(base())) return realFetch(url, options);
      delivered = String(url);
      return new Response(jpeg, { headers: { "Content-Type": "image/jpeg" } });
    });
    const photo = await call(a, "GET", account.photoVersion);
    assert.equal(photo.status, 200);
    assert.match(delivered, /^https:\/\/res\.cloudinary\.com\/test\/image\/authenticated\/s--/);
    assert.ok(delivered.includes(s.uploads[0]!));
    assert.equal(photo.headers.get("content-type"), "image/jpeg");
    assert.match(photo.headers.get("cache-control")!, /no-store/);
    assert.deepEqual(new Uint8Array(await photo.arrayBuffer()), jpeg);
    assert.equal((await call(a, "DELETE", account.photoVersion)).status, 200);
    assert.equal((await record(a))?.image, "https://example.invalid/oauth");
    assert.equal((await me(a)).photoVersion, undefined);
    assert.equal((await call(a, "GET", account.photoVersion)).status, 409);
    assert.deepEqual(s.removed, s.uploads);
  });

  test("Replacement cleans only the prior asset and stale tabs cannot delete the replacement", async (t) => {
    const s = await storage(t);
    const a = await create();
    await put(a);
    const first = (await me(a)).photoVersion;
    assert.equal((await put(a, first)).status, 200);
    const second = (await me(a)).photoVersion;
    assert.notEqual(first, second);
    assert.equal((await call(a, "DELETE", first)).status, 409);
    assert.equal((await put(a, first)).status, 409);
    assert.deepEqual(s.removed, [s.uploads[0]]);
    assert.equal((await record(a))?.customerPhoto.publicId, s.uploads[1]);
    assert.equal((await call(a, "DELETE", second)).status, 200);
    assert.equal((await call(a, "DELETE")).status, 404);
    assert.deepEqual(s.removed, s.uploads);
  });

  test("A provider failure preserves the saved photo and reports a failed cleanup separately", async (t) => {
    const s = await storage(t);
    const a = await create();
    await put(a);
    const v = (await me(a)).photoVersion;
    s.failUpload = true;
    assert.equal((await put(a, v)).status, 502);
    assert.equal((await me(a)).photoVersion, v);
    assert.equal(s.removed.length, 0);
    const realFetch = globalThis.fetch;
    t.mock.method(globalThis, "fetch", (url: string | URL, init?: RequestInit) =>
      String(url).startsWith(base())
        ? realFetch(url, init)
        : Promise.resolve(new Response("not a jpeg")),
    );
    assert.equal((await call(a, "GET", v)).status, 502);
    s.failCleanup = true;
    const res = await call(a, "DELETE", v);
    assert.equal(res.status, 200);
    assert.equal((await res.json()).data.cleanupPending, true);
    assert.equal((await me(a)).photoVersion, undefined);
  });

  test("An account disabled during upload loses the write and its unused upload is removed", async (t) => {
    const s = await storage(t);
    const a = await create();
    s.onUpload = async () => {
      await mongoose.connection
        .db!.collection("user")
        .updateOne({ _id: new mongoose.Types.ObjectId(a.id) }, { $set: { isActive: false } });
    };
    assert.equal((await put(a)).status, 409);
    assert.equal((await record(a))?.customerPhoto, undefined);
    assert.equal(s.uploads.length, 1);
    assert.deepEqual(s.removed, s.uploads);
  });

  test("Only one concurrent upload wins and the losing asset is discarded", async (t) => {
    const a = await create();
    const s = await storage(t);
    const barrier = Promise.withResolvers<void>();
    s.onUpload = async () => {
      if (s.uploads.length === 2) barrier.resolve();
      await barrier.promise;
    };
    const responses = await Promise.all([put(a), put(a)]);
    assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
    const saved = (await record(a))?.customerPhoto.publicId;
    assert.ok(s.uploads.includes(saved));
    assert.deepEqual(
      s.removed,
      s.uploads.filter((id) => id !== saved),
    );
  });
}
