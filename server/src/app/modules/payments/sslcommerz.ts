import { z } from "zod";
import AppError from "../../errors/AppError.js";

const origin = "https://sandbox.sslcommerz.com";
const unavailable = () =>
  new AppError(502, "SSLCommerz could not confirm this operation. Check the payment status.");
export function sandbox() {
  if (process.env.NODE_ENV === "production")
    throw new AppError(503, "Sandbox checkout is disabled in production.");
  const store_id = process.env.SSLCOMMERZ_SANDBOX_STORE_ID?.trim();
  const store_passwd = process.env.SSLCOMMERZ_SANDBOX_STORE_PASSWORD?.trim();
  const callback = process.env.SSLCOMMERZ_CALLBACK_ORIGIN?.trim().replace(/\/$/, "");
  if (
    !store_id ||
    !store_passwd ||
    !callback ||
    !URL.canParse(callback) ||
    new URL(callback).origin !== callback ||
    !callback.startsWith("https://") ||
    callback.length > 165
  )
    throw new AppError(503, "SSLCommerz sandbox is not configured.");
  return { store_id, store_passwd, callback };
}
const data = z.record(z.string(), z.unknown());
type Reply = z.infer<typeof data>;
async function send(path: string, fields: Record<string, string>, post = false): Promise<Reply> {
  const params = new URLSearchParams(fields);
  try {
    const response = await fetch(origin + path + (post ? "" : "?" + params.toString()), {
      ...(post ? { method: "POST", body: params } : {}),
      signal: AbortSignal.timeout(12000),
      redirect: "error",
      cache: "no-store",
    });
    if (!response.ok) throw unavailable();
    return data.parse(await response.json());
  } catch {
    // A validation URL contains the store password. Do not propagate transport errors.
    throw unavailable();
  }
}
export function amountText(minor: number) {
  return Math.floor(minor / 100) + "." + String(minor % 100).padStart(2, "0");
}
export function validCheckout(url: string) {
  if (!URL.canParse(url)) return false;
  const u = new URL(url);
  // GatewayPageURL comes from the sandbox API. Its hosted path can differ from the API path.
  return u.protocol === "https:" && u.origin === origin && !u.username && !u.password;
}
type Order = { attemptId: string; amountMinor: number };
type Contact = {
  name: string;
  email: string;
  address: string;
  city: string;
  phone: string;
  postcode: string;
};
export async function openSession(order: Order, contact: Contact) {
  const { store_id, store_passwd, callback } = sandbox();
  const base = callback + "/api/v1/payments";
  const back = base + "/return/" + order.attemptId + "/";
  const result = await send(
    "/gwprocess/v4/api.php",
    {
      store_id,
      store_passwd,
      tran_id: order.attemptId,
      total_amount: amountText(order.amountMinor),
      currency: "BDT",
      success_url: back + "success",
      fail_url: back + "fail",
      cancel_url: back + "cancel",
      ipn_url: base + "/ipn",
      cus_name: contact.name.slice(0, 50),
      cus_email: contact.email,
      cus_phone: contact.phone,
      cus_add1: contact.address.slice(0, 50),
      cus_city: contact.city.slice(0, 50),
      cus_country: "Bangladesh",
      cus_postcode: contact.postcode,
      product_name: "Waste collection",
      product_category: "Services",
      product_profile: "general",
      num_of_item: "1",
      shipping_method: "NO",
      emi_option: "0",
      format: "json",
    },
    true,
  );
  const { sessionkey, GatewayPageURL } = result;
  if (
    result.status !== "SUCCESS" ||
    typeof sessionkey !== "string" ||
    !sessionkey.trim() ||
    sessionkey.length > 100 ||
    typeof GatewayPageURL !== "string" ||
    !validCheckout(GatewayPageURL)
  )
    throw unavailable();
  return { sessionKey: sessionkey, hostedUrl: GatewayPageURL };
}

function minor(value: unknown) {
  if (typeof value !== "string" && typeof value !== "number") return;
  const m = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(String(value));
  if (m) return Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
}
const successful = (r: Reply) => r.status === "VALID" || r.status === "VALIDATED";
function matches(r: Reply, order: Order) {
  return (
    r.tran_id === order.attemptId &&
    minor(r.amount) === order.amountMinor &&
    (r.currency_type ?? r.currency) === "BDT" &&
    (r.currency === undefined || r.currency === "BDT") &&
    (r.currency_amount === undefined || minor(r.currency_amount) === order.amountMinor)
  );
}
function reference(value: unknown) {
  if (typeof value !== "string" || !value.trim() || value.length > 100) throw unavailable();
  return value;
}
type Result =
  | { status: "PENDING" }
  | { status: "FAILED"; reason: "failed" | "expired" | "initialization" }
  | { status: "UNPAID"; reason: "cancelled" }
  | { status: "PAID"; transactionId: string; validationId: string; method: string };
export type PaymentOutcome = Exclude<Result, { status: "PENDING" }>;

const transactionQueryPath = "/validator/api/merchantTransIDvalidationAPI.php";

// A sandbox session can say FAILED for either a decline or a cancellation.
// Only a unique matching server response can close an ambiguous attempt.
async function resolveFailedSession(
  order: Order,
  sessionKey: string,
  auth: { store_id: string; store_passwd: string; format: string },
): Promise<Result> {
  const detail = await send(transactionQueryPath, { ...auth, tran_id: order.attemptId });
  const count = detail.no_of_trans_found;
  if (
    detail.APIConnect !== "DONE" ||
    (detail.store_id !== undefined && detail.store_id !== auth.store_id) ||
    (count !== undefined && count !== 1 && count !== "1") ||
    !Array.isArray(detail.element) ||
    detail.element.length !== 1
  )
    throw unavailable();
  const parsed = data.safeParse(detail.element[0]);
  if (!parsed.success) throw unavailable();
  const tx = parsed.data;
  if (
    !matches(tx, order) ||
    (tx.sessionkey !== undefined && tx.sessionkey !== sessionKey) ||
    (tx.store_id !== undefined && tx.store_id !== auth.store_id) ||
    (tx.APIConnect !== undefined && tx.APIConnect !== "DONE")
  )
    throw unavailable();
  if (tx.status === "CANCELLED") return { status: "UNPAID", reason: "cancelled" };
  if (tx.status === "FAILED") return { status: "FAILED", reason: "failed" };
  // Conflicting or incomplete evidence leaves the saved session available for a later recheck.
  throw unavailable();
}

// Callbacks only trigger this lookup. No callback field determines the amount or outcome.
export async function verifySession(order: Order, sessionKey: string): Promise<Result> {
  const { store_id, store_passwd } = sandbox();
  const auth = { store_id, store_passwd, format: "json" };
  const query = await send(transactionQueryPath, {
    ...auth,
    sessionkey: sessionKey,
  });
  if (
    (query.APIConnect !== undefined && query.APIConnect !== "DONE") ||
    (query.store_id !== undefined && query.store_id !== store_id) ||
    query.sessionkey !== sessionKey ||
    query.tran_id !== order.attemptId
  )
    throw unavailable();
  if (query.status === "PENDING" || query.status === "UNATTEMPTED") return { status: "PENDING" };
  if (!matches(query, order)) throw unavailable();
  if (query.status === "CANCELLED") return { status: "UNPAID", reason: "cancelled" };
  if (query.status === "EXPIRED") return { status: "FAILED", reason: "expired" };
  if (query.status === "FAILED") {
    if (query.APIConnect !== "DONE") throw unavailable();
    return resolveFailedSession(order, sessionKey, auth);
  }
  if (!successful(query)) throw unavailable();
  const validationId = reference(query.val_id);
  const r = await send("/validator/api/validationserverAPI.php", { ...auth, val_id: validationId });
  if (
    !successful(r) ||
    !matches(r, order) ||
    r.val_id !== validationId ||
    (r.store_id !== undefined && r.store_id !== store_id) ||
    (r.sessionkey !== undefined && r.sessionkey !== sessionKey) ||
    (r.risk_level !== 0 && r.risk_level !== "0") ||
    (query.risk_level !== undefined && query.risk_level !== 0 && query.risk_level !== "0")
  )
    throw unavailable();
  const transactionId = reference(r.bank_tran_id);
  if (query.bank_tran_id !== transactionId) throw unavailable();
  return {
    status: "PAID",
    transactionId,
    validationId,
    method:
      typeof r.card_type === "string" && r.card_type.trim()
        ? r.card_type.slice(0, 60)
        : "SSLCommerz",
  };
}
