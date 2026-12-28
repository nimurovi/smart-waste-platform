"use client";
import { minFeeMinor, maxFeeMinor } from "@/lib/fee-policy";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CreditCard, RefreshCw } from "lucide-react";
import { accessToken, privateEnvelope, AccessError } from "@/lib/access";
import { price } from "../catalog/types";
import { accessMessage } from "../request-list";
import type { Details } from "../pickup/pages";

type Action = "start" | "check" | "resume";
type ResponseData = { attemptId: string; url?: string; status?: string };
function message(e: unknown) {
  const status = e instanceof AccessError ? e.status : 0;
  if ([401, 403, 404].includes(status)) return accessMessage(e);
  if (status === 400) return "Enter your four-digit billing postcode.";
  if (status === 422)
    return "The fee or pickup contact details cannot be used at checkout. Contact support.";
  if (status === 409)
    return "This pickup changed. Refresh the page to see its current payment status.";
  if (status === 503)
    return "SSLCommerz sandbox checkout is unavailable. Ask the project administrator to check the sandbox settings.";
  return "We couldn’t confirm the gateway response. Check Payments before trying again. If you were charged, contact support with your reference.";
}

function useCheckout() {
  const router = useRouter();
  const [busy, setBusy] = useState<Action | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  async function run(action: Action, id: string, postcode?: string) {
    if (busy) return;
    setBusy(action);
    setError("");
    setNotice("");
    try {
      const path =
        action === "start" ? "/payments/checkout/" + id : "/payments/" + id + "/" + action;
      const { data } = await privateEnvelope<ResponseData>(
        path,
        await accessToken(),
        action === "start" ? { postcode } : {},
        "POST",
      );
      if (action === "check") {
        if (data.status !== "PENDING") window.location.reload();
        else {
          setNotice("Payment is still pending. Check again after completing checkout.");
          setBusy(null);
        }
        return;
      }
      if (data.url) {
        const target = new URL(data.url);
        // SSLCommerz chooses the checkout path. Only navigate to the exact HTTPS sandbox origin.
        if (
          target.protocol !== "https:" ||
          target.origin !== "https://sandbox.sslcommerz.com" ||
          target.username ||
          target.password
        )
          throw Error("Invalid checkout destination");
        window.location.assign(target.href);
      } else if (action === "resume" && data.attemptId === id) window.location.reload();
      else router.push("/dashboard/payments/" + encodeURIComponent(data.attemptId));
    } catch (e) {
      setError(message(e));
      setBusy(null);
    }
  }
  return {
    busy,
    run,
    feedback: (
      <>
        {error && (
          <p role="alert" className="notice bad">
            {error}{" "}
            <Link className="catalog-link" href="/dashboard/payments" prefetch={false}>
              Open payments
            </Link>
          </p>
        )}
        {notice && (
          <p role="status" className="notice">
            {notice}
          </p>
        )}
      </>
    ),
  };
}
export function PendingActions({ id, amount }: { id: string; amount: number }) {
  const { run, busy, feedback } = useCheckout();
  return (
    <div className="pay-actions">
      <button className="btn primary" disabled={!!busy} onClick={() => run("check", id)}>
        <RefreshCw size={17} />
        {busy === "check" ? "Checking…" : "Check status"}
      </button>
      {amount >= minFeeMinor && amount <= maxFeeMinor ? (
        <button className="btn outline-btn" disabled={!!busy} onClick={() => run("resume", id)}>
          {busy === "resume" ? "Opening…" : "Resume checkout"}
        </button>
      ) : (
        <p role="status">Outside the checkout range. Check the status and contact an Admin.</p>
      )}
      {feedback}
    </div>
  );
}

export function Checkout({ data }: { data: Details }) {
  const { run, busy, feedback } = useCheckout();
  const fee = data.finalFeeMinor;
  const ref = data.paymentAttemptId;
  if (data.paymentStatus === "PAID" && ref)
    return (
      <Link className="catalog-link" prefetch={false} href={"/dashboard/payments/" + ref}>
        View payment receipt →
      </Link>
    );
  if (data.requestStatus !== "AWAITING_PAYMENT" || !data.feeConfirmedAt || fee == null) return null;
  if (data.paymentStatus === "PENDING" && ref)
    return (
      <div className="payment-box">
        <h3>Payment pending</h3>
        <p>If you’ve already completed checkout, check your payment status first.</p>
        <Link className="catalog-link" prefetch={false} href={"/dashboard/payments/" + ref}>
          View payment and check status →
        </Link>
      </div>
    );
  if (data.feeReview) return null;
  if (fee < minFeeMinor || fee > maxFeeMinor)
    return (
      <div className="payment-box">
        <h3>{fee === 0 ? "No charge due" : "Checkout unavailable"}</h3>
        <p>
          {fee === 0
            ? "This pickup has a zero balance. No payment has been processed."
            : "SSLCommerz accepts ৳10 to ৳500,000. Please contact support about this fee."}
        </p>
      </div>
    );
  if (!["UNPAID", "FAILED"].includes(data.paymentStatus)) return null;
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    run("start", data._id, String(new FormData(e.currentTarget).get("postcode")));
  }
  return (
    <form className="payment-box pickup" onSubmit={submit}>
      <h3>
        <CreditCard size={20} />
        SSLCommerz sandbox
      </h3>
      <p>
        Test checkout only. Use test details and a sandbox payment method. We’ll send the fee, your
        contact details and pickup address to SSLCommerz.
      </p>
      <div className="pay-actions">
        <label>
          Billing postcode
          <input
            name="postcode"
            required
            pattern="[0-9]{4}"
            maxLength={4}
            inputMode="numeric"
            autoComplete="postal-code"
            placeholder="4 digits"
          />
        </label>
        <button type="submit" className="btn primary" disabled={!!busy}>
          {busy ? "Opening checkout…" : (ref ? "Retry payment" : "Pay now") + " · " + price(fee)}
        </button>
      </div>
      {feedback}
      {ref && (
        <Link className="catalog-link" prefetch={false} href={"/dashboard/payments/" + ref}>
          View previous attempt
        </Link>
      )}
    </form>
  );
}
