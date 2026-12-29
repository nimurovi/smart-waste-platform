// Run explicitly from server with node --import tsx tests/payment-flow.mjs --fixture or --sandbox.
import { createRequire } from "node:module";
import { resolve, delimiter, isAbsolute, join, dirname } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { setTimeout as sleep } from "node:timers/promises";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";

const arg = process.argv[2];
if (!["--fixture", "--sandbox"].includes(arg)) throw new Error("Select --fixture or --sandbox");
const live = arg === "--sandbox";
const req = createRequire(resolve("package.json"));
const load = (name) => import(pathToFileURL(resolve("src", name + ".ts")).href);
const mongoose = req("mongoose");
const { MongoMemoryReplSet } = req("mongodb-memory-server-core");
const secret = () => randomBytes(20).toString("hex");
const log = (message) => console.log("[SW358] " + message);
const network = globalThis.fetch;
const sandbox = "https://sandbox.sslcommerz.com";
const path = "/api/v1/payments";
const client = "http://localhost:3000";
const idPattern = /^SW[0-9a-f]{26}$/;
let stage = "startup",
  replica,
  server,
  proxy,
  tunnel,
  local,
  bridge,
  db,
  auth,
  headers,
  requestId,
  link;
let stopping = false,
  aborted = false,
  active = 0;
const refs = [],
  sessionMap = new Map();
let sessionStatus = "none", transactionStatus = "none";
let lastQuery = "none",
  lastReturn = "none",
  lastShape = "none",
  settledAt,
  queryVerified = false;
const mock = new Map();
const flag = () => {
  aborted = true;
};
process.on("SIGINT", flag);
process.on("SIGTERM", flag);
if (process.send) {
  process.on("message", (msg) => {
    if (msg === "stop") flag();
  });
  process.on("disconnect", flag);
  process.channel?.unref();
}
function check(x) {
  if (!x || aborted) throw Error("check");
}
const getPickup = () => db.collection("collectionRequests").findOne({ _id: requestId });
const attempts = () =>
  db.collection("payments").find({ requestId }).sort({ createdAt: 1, _id: 1 }).toArray();
const notices = () => db.collection("notifications").find({ requestId }).toArray();
const post = (url, id) =>
  network(url, {
    method: "POST",
    redirect: "manual",
    body: new URLSearchParams({ tran_id: id }),
    signal: AbortSignal.timeout(32000),
  });
const close = (s) => {
  if (s?.listening) {
    s.close();
    s.closeAllConnections();
  }
};
async function listen(s) {
  s.listen(0, "127.0.0.1");
  await once(s, "listening");
  return "http://127.0.0.1:" + s.address().port;
}
const probePath = "/test-connection/" + secret(),
  probeValue = secret(),
  formBody = "probe=" + secret(),
  formValue = secret();
let probeEnabled = true;
async function relay(r, s) {
  if (probeEnabled && r.method === "POST" && r.url === probePath) {
    try {
      let raw = "";
      for await (const part of r) {
        if (raw.length + part.length > 100) {
          s.writeHead(413).end();
          return;
        }
        raw += part.toString("utf8");
      }
      const isForm = raw === formBody &&
        /^application\/x-www-form-urlencoded/i.test(r.headers["content-type"] || "");
      if (!probeEnabled || (raw !== "" && !isForm)) {
        s.writeHead(404).end();
        return;
      }
      s.writeHead(200, { "Cache-Control": "no-store", "X-SW-Probe": isForm ? formValue : probeValue });
      s.end();
    } catch {
      s.destroy();
    }
    return;
  }
  const send = (status, msg) => {
    s.writeHead(status, {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "referrer-policy": "no-referrer",
    });
    s.end(msg);
  };
  if (r.method !== "POST" || active >= 6) return send(404, "Unavailable");
  const m = /^\/api\/v1\/payments\/return\/(SW[0-9a-f]{26})\/(success|cancel|fail)$/.exec(r.url);
  if (!m && r.url !== path + "/ipn") return send(404, "Unavailable");
  active++;
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of r) {
      size += chunk.length;
      if (size > 65536) return send(413, "Too large");
      chunks.push(chunk);
    }
    let id = m?.[1];
    if (!m) {
      const buf = Buffer.concat(chunks),
        type = r.headers["content-type"] || "";
      if (/^application\/json/i.test(type)) id = JSON.parse(buf.toString())?.tran_id;
      else {
        const form = /^multipart\/form-data;/i.test(type)
          ? await new Response(buf, { headers: { "Content-Type": type } }).formData()
          : new URLSearchParams(buf.toString());
        if (form.getAll("tran_id").length === 1) id = form.get("tran_id");
      }
    }
    if (!refs.includes(id)) return send(404, "Unknown");
    if (m && id === refs.at(-1)) lastReturn = m[2];
    const result = await post(local + r.url, id);
    await result.body?.cancel();
    if (m)
      return send(
        result.status === 303 ? 200 : 502,
        "Return received. Go back to the original SmartWaste tab for the next step. Check PowerShell for the verified result.",
      );
    send(result.status, result.status === 200 ? "OK" : "Pending");
  } catch {
    send(400, "Invalid callback");
  } finally {
    active--;
  }
}
async function stopConnector(child) {
  if (!child || !child.pid || child.exitCode !== null || child.signalCode) return;
  const closed = once(child, "close");
  child.kill();
  await Promise.race([closed, sleep(5000, null, { ref: false })]);
  if (child.exitCode === null && !child.signalCode) throw Error("cleanup");
}
function originFromLine(line,port) {
  const clean=line.replace(/\x1b\[[0-9;]*m/g,'');
  const matches=clean.matchAll(/https:\/\/([a-z0-9][a-z0-9-]*-\d+(?:\.[a-z0-9-]+)?\.devtunnels\.ms)(?=\/|[\s,]|$)/ig);
  for(const m of matches){
    const host=m[1].toLowerCase();
    if(host.split('.')[0].endsWith('-'+port))return 'https://'+host;
  }
}
function describe(line) {
  for (const [pattern, code] of [
    [/too many requests|rate limit|quota|limit exceeded|\b429\b/i, "RATE_LIMIT"],
    [/certificate|TLS handshake/i, "TLS_CERTIFICATE"],
    [/no such host|unable to resolve|name resolution/i, "DNS"],
    [/access is denied|permission denied/i, "PERMISSION"],
    [/not logged in|unauthorized|authentication failed|sign in/i, "LOGIN"],
    [/connection reset|connection refused|network is unreachable/i, "CONNECTION"],
    [/timed out|timeout|deadline exceeded/i, "TIMEOUT"],
    [/unrecognized|unknown option/i, "CLI_OPTIONS"],
  ]) if (pattern.test(line)) return code;
}
async function probe(origin, form = false) {
  try {
    const response = await network(origin + probePath, {
      method: "POST",
      headers: {
        "Cache-Control": "no-store",
        ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
      },
      body: form ? formBody : "",
      signal: AbortSignal.timeout(6500),
      redirect: "manual",
    });
    const correct = response.status === 200 && response.headers.get("x-sw-probe") === (form ? formValue : probeValue);
    await response.body?.cancel();
    return correct ? "OK" : response.status === 200 ? "WRONG_RESPONSE" : "HTTP_" + response.status;
  } catch (e) {
    const code = e?.cause?.code;
    return [
      "ENOTFOUND",
      "ECONNRESET",
      "ECONNREFUSED",
      "EAI_AGAIN",
      "ETIMEDOUT",
      "UND_ERR_CONNECT_TIMEOUT",
      "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
    ].includes(code)
      ? code
      : e?.name === "TimeoutError"
        ? "TIMEOUT"
        : "HTTPS_FAILED";
  }
}
async function tunnelOrigin() {
  stage = "Microsoft Dev Tunnels CLI";
  const here = dirname(fileURLToPath(import.meta.url));
  const win = process.platform === 'win32';
  const paths = (process.env.PATH || '').split(delimiter).map(p=>p.replace(/^"|"$/g,''));
  const exe = paths.filter(isAbsolute).map(p=>join(p,win?'devtunnel.exe':'devtunnel')).find(p=>existsSync(p));
  check(exe);
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    /^(systemroot|windir|path|pathext|temp|tmp|home|userprofile|homedrive|homepath|localappdata|appdata|programdata|comspec|processor_architecture|programfiles|programfiles\(x86\)|username|userdomain|systemdrive|https_proxy|http_proxy|no_proxy)$/i.test(key)));
  env.NO_COLOR='1';
  const opts={cwd:here,env};
  const port = proxy.address().port;
  stage = "Microsoft callback tunnel before checkout";
  const child = spawn(exe, ["host", "-p", String(port), "--allow-anonymous"], {
    ...opts, stdio: ["ignore", "pipe", "pipe"], windowsHide: true,
  });
  tunnel = child;
  let url, exited = false, ready = false, conflict = false;
  const issues = new Set();
  child.on("error", () => {
    issues.add("CLI_ERROR");
    exited = true;
    if (ready && !stopping) flag();
  });
  child.on("close", () => {
    exited = true;
    if (ready && !stopping) flag();
  });
  for (const stream of [child.stdout, child.stderr]) {
    createInterface({ input: stream, crlfDelay: Infinity }).on("line", (line) => {
      const candidate = originFromLine(line, port);
      if (candidate && url && candidate !== url) {
        conflict = true;
        if (ready && !stopping) flag();
      }
      if (candidate) url = candidate;
      const issue = describe(line);
      if (issue) issues.add(issue);
    });
  }
  const connected = () => !aborted && !conflict && !exited && child.exitCode === null && !child.signalCode;
  const deadline = Date.now() + 45000;
  while (connected() && !url && Date.now() < deadline) await sleep(200);
  for (let i = 1; i <= 6 && url && connected(); i++) {
    const empty = await probe(url);
    const form = empty === "OK" && connected() ? await probe(url, true) : "SKIPPED";
    log("Diagnostic Microsoft attempt=" + i + " HTTPS_POST=" + empty + " FORM_POST=" + form);
    if (empty === "OK" && form === "OK" && connected()) {
      probeEnabled = false;
      ready = true;
      log("PASS Microsoft HTTPS callback relay and form probe");
      return url;
    }
    if (/WRONG_RESPONSE|CERT|SIGNATURE|HTTP_(3[0-9][0-9]|401|403|429)/.test(empty + " " + form)) break;
    if (i < 6 && connected()) await sleep(3000);
  }
  log("Diagnostic Microsoft assigned=" + (conflict ? "ambiguous" : url ? "yes" : "no") +
    " signals=" + ([...issues].join(",") || "none"));
  stage = "callback unavailable before checkout. No payment session created";
  check(false);
}
async function api(route, method = "POST", body = {}) {
  const { token } = await auth.api.getToken({ headers });
  check(token);
  const r = await network(local + path + route, {
    method,
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: method === "POST" ? JSON.stringify(body) : undefined,
    redirect: "error",
    signal: AbortSignal.timeout(35000),
  });
  const json = await r.json();
  return { code: r.status, data: json.data };
}
async function open() {
  const r = await api("/checkout/" + requestId, "POST", { postcode: "1230" });
  check(r.code === 200 && idPattern.test(r.data.attemptId) && !refs.includes(r.data.attemptId));
  const u = new URL(r.data.url);
  check(u.origin === sandbox && !u.username && !u.password);
  const id = r.data.attemptId;
  refs.push(id);
  sessionStatus = transactionStatus = "none";
  lastQuery = "none";
  lastShape = "none";
  lastReturn = "none";
  queryVerified = false;
  const row = await getPickup(),
    records = await attempts(),
    item = records.at(-1);
  check(
    row.paymentStatus === "PENDING" &&
      row.paymentAttemptId === id &&
      records.length === refs.length &&
      item.attemptId === id &&
      item.status === "PENDING" &&
      item.amountMinor === 50000 &&
      item.currency === "BDT" &&
      item.sessionKey &&
      item.hostedUrl === r.data.url,
  );
  sessionMap.set(item.sessionKey, id);
  check(sessionMap.size === refs.length);
  const pagePath = runPage;
  link = { path: pagePath, submit: pagePath + "/go/" + secret(), url: r.data.url,
    used: false, seen: false, ready: false, until: 0 };
  return id;
}
// Observe a small allowlist of status and field-presence flags only. Never log URLs or provider payloads.
const knownStatus = (value) =>
  ["PENDING", "UNATTEMPTED", "CANCELLED", "CANCELED", "CANCEL", "FAILED", "EXPIRED",
    "VALID", "VALIDATED"].includes(value) ? value : "other";

function amountMatches(value) {
  return (typeof value === "number" || typeof value === "string") && /^500(?:\.0{1,2})?$/.test(String(value));
}
function recordMatches(q, id, key, store) {
  return q?.tran_id === id && amountMatches(q.amount) &&
    (q.currency_type ?? q.currency) === "BDT" &&
    (q.currency === undefined || q.currency === "BDT") &&
    (q.currency_amount === undefined || amountMatches(q.currency_amount)) &&
    (q.sessionkey === undefined || q.sessionkey === key) &&
    (q.store_id === undefined || q.store_id === store);
}
function observe(q, id, key, store, byId) {
  if (id !== refs.at(-1)) return;
  queryVerified = false;
  lastQuery = "none";
  if (!byId) {
    transactionStatus = "none";
    sessionStatus = knownStatus(q?.status);
    const valid = (q?.APIConnect === "DONE" || (q?.APIConnect === undefined && sessionStatus !== "FAILED")) &&
      q?.sessionkey === key && recordMatches(q, id, key, store);
    lastShape = valid ? "session-matched" : "session-mismatch";
    if (!valid || sessionStatus === "FAILED") return;
    lastQuery = sessionStatus;
    queryVerified = ["CANCELLED", "VALID", "VALIDATED"].includes(sessionStatus);
    return;
  }
  const row = q?.element?.[0];
  transactionStatus = knownStatus(row?.status);
  const valid = sessionStatus === "FAILED" && lastShape === "session-matched" &&
    sessionMap.get(key) === id && q?.APIConnect === "DONE" &&
    (q.store_id === undefined || q.store_id === store) &&
    [undefined, 1, "1"].includes(q.no_of_trans_found) &&
    Array.isArray(q.element) && q.element.length === 1 &&
    recordMatches(row, id, key, store) &&
    (row.APIConnect === undefined || row.APIConnect === "DONE");
  lastShape = valid ? "transaction-matched" : "transaction-mismatch";
  if (valid && ["FAILED", "CANCELLED"].includes(transactionStatus)) {
    lastQuery = transactionStatus;
    queryVerified = true;
  }
}
async function gateway(input, init) {
  const u = new URL(String(input));
  if (u.origin === local || u.origin === bridge) return network(input, init);
  check(u.origin === sandbox && init?.redirect === "error" && !u.username && !u.password);
  const create = u.pathname === "/gwprocess/v4/api.php",
    query = u.pathname === "/validator/api/merchantTransIDvalidationAPI.php";
  check(create || query || u.pathname === "/validator/api/validationserverAPI.php");
  const params = create ? init.body : u.searchParams;
  const byId = query && params.has("tran_id");
  const key = byId
    ? [...sessionMap].find(([, ref]) => ref === params.get("tran_id"))?.[0]
    : params.get("sessionkey");
  const id = query ? sessionMap.get(key) : null;
  const store = params.get("store_id");
  if (query) check(id && store && (byId !== params.has("sessionkey")));
  if (create) {
    if (live) check(tunnel?.pid && !tunnel.killed && tunnel.exitCode === null && !tunnel.signalCode && !probeEnabled);
    check(
      params.get("currency") === "BDT" &&
        params.get("total_amount") === "500.00" &&
        params.get("ipn_url") === process.env.SSLCOMMERZ_CALLBACK_ORIGIN + path + "/ipn",
    );
    check(refs.length < 3);
  }
  if (live) {
    const r = await network(input, init);
    if (query && id) {
      try {
        observe(await r.clone().json(), id, key, store, byId);
      } catch {
        queryVerified = false;
        lastShape = "invalid-json";
      }
    }
    return r;
  }
  if (create) {
    const ref = params.get("tran_id");
    mock.set(ref, "PENDING");
    return Response.json({
      status: "SUCCESS",
      sessionkey: "s" + ref,
      GatewayPageURL: sandbox + "/example/" + ref,
    });
  }
  const ref = query ? id : params.get("val_id").slice(1);
  check(mock.has(ref));
  const state = mock.get(ref);
  // Reproduce the two different sandbox replies for a cancelled checkout.
  if (byId) {
    const result = {
      APIConnect: "DONE",
      no_of_trans_found: 1,
      element: [{ status: state, tran_id: ref, amount: "500.00", currency: "BDT" }],
    };
    observe(result, id, key, store, true);
    return Response.json(result);
  }
  const result = {
    APIConnect: "DONE",
    status: query ? (state === "CANCELLED" ? "FAILED" : state) : "VALIDATED",
    sessionkey: "s" + ref,
    tran_id: ref,
    amount: "500.00",
    currency: "BDT",
    currency_type: "BDT",
    currency_amount: "500.00",
    val_id: "v" + ref,
    bank_tran_id: "b" + ref,
    risk_level: "0",
    card_type: "TEST",
  };
  if (query) observe(result, ref, key, store, false);
  return Response.json(result);
}
// One private loopback page for this run. Each attempt has its own POST capability.
const runPage = "/open/" + secret();
const steps = ["Fail", "Cancel", "Success"];
function pageState() {
  if (!link?.ready) return "checking";
  if (link.used) return "sent-" + refs.length;
  if (Date.now() >= link.until) return "expired";
  return "ready-" + refs.length;
}
function handleLaunch(r, s) {
  const nonce = secret();
  const security = {
    "Cache-Control": "no-store",
    "Referrer-Policy": "same-origin",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Content-Security-Policy":
      "default-src 'none'; style-src 'unsafe-inline'; connect-src 'self'; script-src 'nonce-" +
      nonce + "'; base-uri 'none'; frame-ancestors 'none'; form-action 'self' " + sandbox,
  };
  const send = (code, msg) => {
    s.writeHead(code, { ...security, "Content-Type": "text/plain; charset=utf-8" });
    s.end(msg);
  };
  r.resume();
  if (!local || r.headers.host !== new URL(local).host || aborted || stopping)
    return send(404, "Check the current test in PowerShell.");
  const state = pageState();
  const ready = state.startsWith("ready-");
  const read = r.method === "HEAD" || r.method === "GET";
  if (read && r.url === runPage + "/state") return send(200, state);
  if (r.method === "POST" && r.url === link?.submit) {
    if (r.headers.origin !== local) {
      if (live) log("Diagnostic local POST rejected by origin check");
      return send(403, "Use the button in the SmartWaste tab.");
    }
    if (!ready) return send(410, "This button is no longer active. Return to the SmartWaste tab.");
    const target = link.url;
    link.used = true;
    link.url = null;
    s.writeHead(303, { ...security, "Referrer-Policy": "no-referrer", Location: target });
    s.end();
    if (live) log("Diagnostic sandbox redirect sent on attempt " + refs.length);
    return;
  }
  if (!read || r.url !== runPage) return send(404, "Use the current local page from PowerShell.");
  s.writeHead(200, { ...security, "Content-Type": "text/html; charset=utf-8" });
  if (r.method === "HEAD") return s.end();
  if (ready && !link.seen) {
    link.seen = true;
    if (live) log("Diagnostic SmartWaste page served for attempt " + refs.length);
  }
  const action = steps[refs.length - 1];
  const guide = {
    Fail: "Choose <strong>Failed</strong> in the simulator. Return to this tab after the gateway responds.",
    Cancel: "On the first checkout screen, look for a cancellation option. Use the <strong>× inside the payment panel</strong> before selecting a method. Confirm only if the gateway asks to cancel. Closing the browser tab does not verify cancellation.",
    Success: "Choose <strong>Success</strong> in the simulator. Check PowerShell for the final server verification.",
  };
  const title = ready ? "Test " + action : state === "expired" ? "Time expired" :
    state === "checking" ? "Checking the result" : "Checkout opened";
  const help = ready ? guide[action] : state.startsWith("sent-") ?
    "Finish in the sandbox tab, then return here. " + guide[action] :
    "Check PowerShell for the verified result. Keep this tab open while the test runs.";
  const form = ready ?
    '<form method="post" target="_blank" rel="noopener" action="' + link.submit +
    '"><button type="submit">Open sandbox · ' + action + ' ↗</button></form>' : "";
  const sequence = steps.map((label, i) => '<li' +
    (i === refs.length - 1 ? ' aria-current="step"' : '') + '>' + (i+1) + '. ' + label + '</li>').join("");
  s.end(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>SmartWaste · ${title}</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f4f7f3;
color:#113b31;font:1rem/1.5 system-ui,sans-serif;padding:15px}
main{background:white;width:min(100%,32rem);padding:clamp(18px,5vw,34px);border:1px solid #d8e4dc;
border-radius:22px;box-shadow:0 10px 38px #133a2910}
header{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
b{font-size:1.28rem;letter-spacing:-.04em}span{background:#e4f4e8;padding:5px 12px;border-radius:20px;font-size:.86rem}
h1{font-size:1.85rem;line-height:1.2;letter-spacing:-.04em;margin:12px 0}
ol{display:flex;padding:0;gap:10px;list-style:none;font-size:.88rem;color:#50645c;flex-wrap:wrap;margin:22px 0}
li{flex:1 0 auto;border-top:4px solid #d8e4dc;padding-top:6px}
[aria-current]{border-color:#07855f;font-weight:bold;color:#07573f}
p{margin:12px 0}small{font-size:.9rem;color:#4c6058;display:block;margin:12px 0}
button{width:100%;padding:14px;border:0;background:#07573f;color:white;border-radius:12px;
font:inherit;font-weight:650;cursor:pointer}button:hover{background:#043e30}
button:focus-visible{outline:3px solid #297952;outline-offset:4px}button:disabled{background:#4b695e}
footer{margin-top:18px;border-top:1px solid #d8e4dc;padding-top:12px;color:#495c54;font-size:.9rem}
</style></head><body><main><header><b>SmartWaste</b><span>Sandbox · Test only</span></header>
<ol>${sequence}</ol><small>BDT 500.00 · Attempt ${refs.length} of 3</small>
<h1>${title}</h1><p>${help}</p>
${form}
<p id="note" role="status">Keep this tab open. Each checkout opens in a new tab. Refresh this page if it does not update.</p>
<footer>Use test controls only. Never enter real payment details. If an option is missing, stop with Ctrl+C in PowerShell.</footer>
</main><script nonce="${nonce}">
const initial = "${state}";
const form = document.querySelector("form");
const note = document.getElementById("note");
let busy = false, errors = 0;
if (form) form.addEventListener("submit", () => {
  note.textContent = "After the sandbox responds, come back to this tab.";
});
async function update() {
  if (busy) return;
  busy = true;
  try {
    const response = await fetch(location.pathname + "/state", {cache:"no-store", redirect:"error"});
    if (!response.ok) throw Error();
    const next = await response.text();
    errors = 0;
    if (next !== initial) {
      if (form) form.querySelector("button").disabled = true;
      if (next === "checking") note.textContent = "Checking the result. Watch PowerShell for confirmation.";
      else location.reload();
    }
  } catch {
    if (++errors >= 3) {
      clearInterval(timer);
      if (form) form.querySelector("button").disabled = true;
      note.textContent = "The local verifier is no longer responding. Check PowerShell for the result.";
    }
  } finally { busy = false; }
}
const timer = setInterval(update, 1500);
window.addEventListener("focus", update);
document.addEventListener("visibilitychange", () => { if (!document.hidden) update(); });
</script></body></html>`);
}
let previousSubmit;
async function testLaunch() {
  const page = local + link.path;
  const target = link.url;
  const call = (url, method, origin = local) =>
    network(url, { method, redirect: "manual", headers: { Origin: origin }, signal: AbortSignal.timeout(5000) });
  const poll = () => call(page + "/state", "GET").then((r) => r.text());
  check(page === local + runPage && (await poll()) === "ready-" + refs.length);
  if (previousSubmit) {
    const stale = await call(previousSubmit, "POST");
    check(stale.status === 404 && !stale.headers.has("location") && !link.used);
    await stale.body?.cancel();
  }
  const head = await call(page, "HEAD");
  check(head.status === 200 && !head.headers.has("location"));
  let action;
  for (let pass = 0; pass < 2; pass++) {
    const r = await call(page, "GET");
    const html = await r.text();
    check(r.status === 200 && !r.headers.has("location") && !html.includes(target));
    action = html.match(/<form method="post" target="_blank" rel="noopener" action="(\/open\/[a-f0-9]{40}\/go\/[a-f0-9]{40})">/)?.[1];
    check(action === link.submit && !link.used);
  }
  const endpoint = local + action;
  previousSubmit = endpoint;
  const denied = await call(endpoint, "POST", "https://unrelated.example");
  await denied.body?.cancel();
  check(denied.status === 403 && !link.used);
  const pair = await Promise.all([call(endpoint, "POST"), call(endpoint, "POST")]);
  const moved = pair.find((r) => r.status === 303);
  check(moved?.headers.get("location") === target && new URL(target).origin === sandbox);
  check(pair.some((r) => r.status === 410 && !r.headers.has("location")) && link.used && !link.url);
  for (const r of pair) await r.body?.cancel();
  const used = await call(page, "GET");
  check(used.status === 200 && !used.headers.has("location") && !(await used.text()).includes("<form"));
  check((await poll()) === "sent-" + refs.length);
  log("PASS Shared page, reload, readiness and single-use button on attempt " + refs.length);
}

async function setup() {
  stage = "sandbox configuration";
  if (live) {
    const env = existsSync(".env") ? req("dotenv").parse(readFileSync(".env")) : {};
    check(
      process.env.NODE_ENV !== "production" &&
        env.NODE_ENV !== "production" &&
        process.env.NODE_TLS_REJECT_UNAUTHORIZED !== "0",
    );
    for (const field of ["SSLCOMMERZ_SANDBOX_STORE_ID", "SSLCOMMERZ_SANDBOX_STORE_PASSWORD"]) {
      const v = process.env[field] || env[field];
      check(v?.trim());
      process.env[field] = v.trim();
    }
  } else
    Object.assign(process.env, {
      SSLCOMMERZ_SANDBOX_STORE_ID: "mock",
      SSLCOMMERZ_SANDBOX_STORE_PASSWORD: secret(),
    });
  stage = "temporary database";
  replica = await MongoMemoryReplSet.create({ replSet: { count: 1, ip: "127.0.0.1" } });
  const uri = replica.getUri("payment_flow_" + secret());
  check(/^mongodb:\/\/127\.0\.0\.1:\d+\/payment_flow_/.test(uri));
  Object.assign(process.env, {
    NODE_ENV: "test",
    PORT: "5000",
    DATABASE_URL: uri,
    CLIENT_URL: client,
    BETTER_AUTH_URL: "http://localhost:5000",
    BETTER_AUTH_SECRET: secret(),
    CLOUDINARY_CLOUD_NAME: "test",
    CLOUDINARY_API_KEY: "test",
    CLOUDINARY_API_SECRET: "test",
    RUN_CLOUDINARY_TESTS: "0",
    BETTER_AUTH_TELEMETRY: "0",
    SSLCOMMERZ_CALLBACK_ORIGIN: "https://callback.example.test",
  });
  await mongoose.connect(uri);
  db = mongoose.connection.db;
  check((await db.collection("payments").countDocuments({})) === 0);
  stage = "temporary Express server";
  const app = (await load("app")).default;
  auth = (await load("app/modules/auth/auth")).default();
  await auth.$context;
  (await load("app/modules/auth/auth.route")).default(auth);
  (await load("app/modules/access/access.route")).registerAccessRoutes(auth);
  server = createServer((r, s) => {
    if (r.url?.startsWith("/open/")) return handleLaunch(r, s);
    app(r, s);
  });
  local = await listen(server);
  proxy = createServer({ requestTimeout: 15000, headersTimeout: 10000 }, relay);
  bridge = await listen(proxy);
  globalThis.fetch = gateway;
  stage = "temporary Customer";
  const email = secret().slice(0, 12) + "@example.test",
    password = secret();
  const baseHeaders = new Headers({ origin: client });
  await auth.api.signUpEmail({
    body: { email, password, name: "Sandbox Customer", phone: "+8801700000000" },
    headers: baseHeaders,
  });
  const signed = await auth.api.signInEmail({
    body: { email, password },
    headers: baseHeaders,
    asResponse: true,
  });
  check(signed.ok);
  headers = new Headers({
    origin: client,
    cookie: signed.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; "),
  });
  const session = await auth.api.getSession({ headers });
  check(session?.user.role === "CUSTOMER");
  const now = new Date();
  requestId = new mongoose.Types.ObjectId();
  await db.collection("collectionRequests").insertOne({
    _id: requestId,
    requestNumber: "SW-" + requestId,
    customerId: session.user.id,
    customerSnapshot: { name: "Sandbox Customer", email, phone: "01700000000" },
    pickup: { address: "Test Street", cityOrDistrict: "Dhaka" },
    currency: "BDT",
    collectedAt: now,
    feeConfirmedAt: now,
    estimatedFeeMinor: 50000,
    finalFeeMinor: 50000,
    paymentStatus: "UNPAID",
    requestStatus: "AWAITING_PAYMENT",
    createdAt: now,
    history: [],
  });
  stage = "isolated callback relay";
  check((await probe(bridge)) === "OK" && (await probe(bridge, true)) === "OK");
  log("PASS Private callback relay on loopback and dummy form");
  if (live) process.env.SSLCOMMERZ_CALLBACK_ORIGIN = await tunnelOrigin();
  else probeEnabled = false;
  check((await probe(bridge)) === "HTTP_404" && (await probe(bridge, true)) === "HTTP_404");
  log("PASS Isolated database, Customer and confirmed BDT 500.00 test pickup");
}
async function callback(id, action) {
  const r = await post(bridge + path + (action === "ipn" ? "/ipn" : "/return/" + id + "/" + action), id);
  const code = r.status;
  await r.body?.cancel();
  return code;
}
async function waitForOutcome(id, target, action) {
  link.until = Date.now() + 360000;
  link.ready = true;
  if (!live) {
    await testLaunch();
    check((await callback(id, "success")) === 200);
    check((await getPickup()).paymentStatus === "PENDING");
    mock.set(id, target);
    const result = await Promise.all([
      callback(id, action),
      callback(id, "ipn"),
      api("/" + id + "/check"),
    ]);
    check(result[0] === 200 && result[1] === 200 && result[2].code === 200);
  } else {
    if (refs.length === 1) {
      log("Diagnostic Open this ONE private SmartWaste page and keep it open for all three attempts.");
      log(local + runPage);
    } else {
      log("Diagnostic Return to the SAME SmartWaste tab now. Refresh it if needed. There is no second link.");
    }
    log(
      "Choose " +
        action.toUpperCase() +
        " in the hosted sandbox. Test options only. Keep the link private.",
    );
    const start = Date.now();
    let reminder = start + 45000;
    let next = start + 15000,
      errors = 0;
    while (Date.now() - start < 360000) {
      check(!aborted);
      if ((await getPickup()).paymentStatus !== "PENDING") break;
      if (!link.used && Date.now() >= reminder) {
        log("Diagnostic Waiting for attempt " + refs.length + " in the original SmartWaste tab. Page served=" +
          (link.seen ? "yes" : "no") + ". Refresh that tab and click Open sandbox.");
        reminder = Date.now() + 60000;
      }
      if (link.used && Date.now() >= next) {
        const r = await api("/" + id + "/check");
        if (r.code !== 200) {
          errors++;
          check(errors < 3);
        } else errors = 0;
        next = Date.now() + 20000;
      }
      await sleep(1000);
    }
  }
  log("Diagnostic session=" + sessionStatus + " transaction=" + transactionStatus + " fields=" + lastShape);
  if (!live && target === "CANCELLED") check(sessionStatus === "FAILED" && transactionStatus === "CANCELLED");
  const opened = link.used;
  if (live && !opened) log("Diagnostic local button was never submitted. Page served=" + (link.seen ? "yes" : "no"));
  link = null;
  check(
    opened && queryVerified &&
      (target === "VALID" ? ["VALID", "VALIDATED"].includes(lastQuery) : target === lastQuery),
  );
}
async function verifyHistory() {
  const records = await attempts(),
    row = await getPickup(),
    ns = await notices();
  const expected = ["FAILED", "UNPAID", "PAID"],
    reasons = ["failed", "cancelled", undefined];
  const events = ["Checkout failed", "Checkout cancelled", "Payment verified"];
  const index = refs.length - 1;
  check(
    records.length === refs.length &&
      row.history.length === refs.length &&
      row.paymentAttemptId === refs[index] &&
      row.finalFeeMinor === 50000,
  );
  for (let j = 0; j <= index; j++) {
    const x = records[j],
      read = await api("/" + refs[j], "GET");
    check(
      x.attemptId === refs[j] &&
        x.status === expected[j] &&
        x.reason === reasons[j] &&
        x.closedAt &&
        x.amountMinor === 50000 &&
        x.currency === "BDT" &&
        !x.sessionKey &&
        !x.hostedUrl,
    );
    check(
      read.code === 200 &&
        read.data.status === expected[j] &&
        read.data.reason === reasons[j] &&
        !read.data.sessionKey &&
        !read.data.hostedUrl &&
        !read.data.validationId,
    );
    check(row.history[j].event === events[j] && x.customerId === row.customerId);
    if (j < 2) check(!x.paidAt && !x.transactionId && !x.validationId);
  }
  check(row.paymentStatus === expected[index]);
  if (index < 2) check(!row.paidAt && row.requestStatus === "AWAITING_PAYMENT" && ns.length === 0);
  else {
    const x = records[2];
    check(
      row.requestStatus === "PAID" &&
        row.paidAt &&
        x.paidAt &&
        x.transactionId &&
        x.validationId &&
        row.paidAt.getTime() === x.paidAt.getTime(),
    );
    check(
      ns.length === 1 &&
        ns[0].userId === row.customerId &&
        records.filter((v) => v.status === "PAID").length === 1,
    );
    const fingerprint = JSON.stringify([
      x.transactionId,
      x.validationId,
      row.paidAt,
      ns[0]._id,
      row.decisionVersion,
    ]);
    if (settledAt) check(fingerprint === settledAt);
    else settledAt = fingerprint;
  }
}
async function run() {
  await setup();
  for (const [target, action] of [
    ["FAILED", "fail"],
    ["CANCELLED", "cancel"],
    ["VALID", "success"],
  ]) {
    stage = "create " + action + " checkout";
    const id = await open();
    if (refs.length > 1) {
      stage = "repeat previous callbacks during retry";
      for (const prior of refs.slice(0, -1)) {
        check((await callback(prior, "ipn")) === 200 && (await callback(prior, "success")) === 200);
      }
      const row = await getPickup();
      check(
        row.paymentAttemptId === id &&
          row.paymentStatus === "PENDING" &&
          row.history.length === refs.length - 1 &&
          !(await notices()).length,
      );
    }
    stage = "verify " + action + " outcome";
    await waitForOutcome(id, target, action);
    stage = action + " pickup, attempt and history";
    await verifyHistory();
    log("PASS " + target + " confirmed on attempt " + refs.length);
  }
  stage = "duplicate callback and checkout protection";
  const id = refs[2];
  const codes = await Promise.all([
    callback(id, "ipn"),
    callback(id, "ipn"),
    callback(id, "success"),
    callback(id, "cancel"),
    callback(refs[0], "success"),
    callback(refs[1], "ipn"),
  ]);
  check(codes.every((c) => c === 200));
  check((await api("/" + id + "/check")).code === 200);
  const resume = await api("/" + id + "/resume");
  check(resume.code === 200 && !resume.data.url);
  check((await api("/checkout/" + requestId, "POST", { postcode: "1230" })).code === 409);
  await verifyHistory();
  log("PASS Three distinct attempts, one paid record, one settlement event and one owner notification");
  log("PASS Late callbacks, duplicate callbacks and blocked checkout after settlement");
}
let ok = false;
try {
  await run();
  ok = true;
} catch {
  log("FAIL " + stage);
  if (live && refs.length)
    log("Diagnostic return=" + lastReturn + " session=" + sessionStatus +
      " transaction=" + transactionStatus + " fields=" + lastShape);
} finally {
  stopping = true;
  globalThis.fetch = network;
  try {
    await stopConnector(tunnel);
    if (tunnel) log("Diagnostic Microsoft connector stopped");
  } catch {
    ok = false;
  }
  close(proxy);
  close(server);
  try {
    await mongoose.disconnect();
  } catch {
    ok = false;
  }
  try {
    await replica?.stop();
  } catch {
    ok = false;
  }
}
if (ok && !aborted) log(live ? "SANDBOX PASS" : "FIXTURE PASS");
else {
  log("STOP Verification or cleanup incomplete");
  process.exitCode = 1;
}
