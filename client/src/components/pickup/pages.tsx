import { Checkout } from "../payments/checkout";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Clock3, MapPin, Recycle } from "lucide-react";
import { AccessError, privateApi, type Viewer, type Overview } from "@/lib/access";
import { RequestList } from "../request-list";
import { price } from "../catalog/types";
import { CancelPickup } from "./cancel";
import { PickupForm } from "./form";
import type { Estimate, Options } from "./types";

export type Details = {
  rejectionReason?: string;
  _id: string;
  requestNumber: string;
  requestStatus: string;
  paymentStatus: string;
  paymentAttemptId?: string;
  estimatedFeeMinor?: number;
  finalFeeMinor?: number;
  feeReview?: boolean;
  collectionNotes?: string;
  collectionStartedAt?: string;
  collectedAt?: string;
  completedAt?: string;
  feeConfirmedAt?: string;
  proofUrl?: string;
  operator?: { name: string; phone?: string };
  canCancel: boolean;
  history?: { event: string; at: string; to: string }[];
  pickup?: Partial<Estimate["pickup"]> & { confirmedDate?: string; confirmedSlot?: string };
  items?: (Partial<Estimate["items"][number]> & {
    actualGrams?: number;
    finalLineMinor?: number;
    photoUrl?: string;
    processingStatus?: string;
    processing?: {
      recyclableGrams: number;
      nonRecyclableGrams: number;
      notes?: string;
      processedAt?: string;
      centerName?: string;
    };
  })[];
};
const status = (s: string) => s.replaceAll("_", " ").toLowerCase();
const amount = (value?: number) => (value == null ? "Pending" : price(value));
const kg = (value?: number) => (value == null ? "Pending" : value / 1000 + " kg");
const date = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dhaka",
  dateStyle: "medium",
  timeStyle: "short",
});
export type PickupPage = "new" | "history" | Promise<{ id: string }>;

async function get<T>(path: string, token: string) {
  try {
    return await privateApi<T>(path, token);
  } catch (e) {
    if (e instanceof AccessError) {
      if (e.status === 401) redirect("/login");
      if (e.status === 403) redirect("/access-denied");
      if (e.status === 404) notFound();
    }
    throw e;
  }
}

export async function PickupPageBody({
  page,
  viewer,
  token,
}: {
  page: PickupPage;
  viewer: Viewer;
  token: string;
}) {
  if (page === "new") {
    if (!/^\+?[0-9]{7,15}$/.test(viewer.phone))
      return (
        <div className="panel">
          <h2>Add a contact number</h2>
          <p className="description">Your Operator needs a phone number to arrange the pickup.</p>
          <Link href="/dashboard/profile" className="btn primary">
            Update profile
          </Link>
        </div>
      );
    return <PickupForm options={await get<Options>("/requests/options", token)} />;
  }
  if (page === "history") {
    const { recent, counts, total } = await get<Overview>("/dashboards/customer", token);
    return <RequestList initial={recent} counts={counts} total={total} customer />;
  }
  const { id } = await page;
  if (!/^[a-f0-9]{24}$/i.test(id)) notFound();
  const data = await get<Details>("/requests/" + id, token);
  return <RequestDetails data={data} />;
}

export function RequestDetails({
  data,
  admin,
  operatorView,
}: {
  data: Details;
  admin?: boolean;
  operatorView?: boolean;
}) {
  const { pickup, operator } = data;
  const processed =
    data.items?.filter((i) => i.processingStatus === "PROCESSED" && i.processing) ?? [];
  const recovered = processed.reduce((n, i) => n + (i.processing?.recyclableGrams ?? 0), 0);
  const other = processed.reduce((n, i) => n + (i.processing?.nonRecyclableGrams ?? 0), 0);
  const closed = ["CANCELLED", "REJECTED"].includes(data.requestStatus);
  return (
    <div className="pickup-detail">
      {!admin && !operatorView && (
        <Link className="catalog-link" href="/dashboard/requests">
          <ArrowLeft size={16} />
          My requests
        </Link>
      )}
      <section className="panel">
        <div className="pickup-head">
          <h2>{data.requestNumber}</h2>
          <span className="pickup-badge">{status(data.requestStatus)}</span>
        </div>
        {data.rejectionReason && (
          <p className="notice bad">
            <strong>Reason for rejection</strong>
            <br />
            {data.rejectionReason}
          </p>
        )}
        {data.requestStatus === "CANCELLED" && (
          <p className="notice" role="status">
            This pickup has been cancelled.
          </p>
        )}
        <h3>
          <Recycle size={18} />
          Materials
        </h3>
        {data.items?.map((item, i) => (
          <div className="pickup-line" key={i}>
            <div>
              <strong>{item.categoryName}</strong>
              <p>
                Estimated · {kg(item.estimatedGrams)}{" "}
                {item.savedUnitPriceMinor != null &&
                  "× " + price(item.savedUnitPriceMinor) + " / kg"}
              </p>
              {item.actualGrams != null && (
                <p>
                  Collected · {kg(item.actualGrams)}
                  {item.finalLineMinor != null && " · " + amount(item.finalLineMinor)}
                </p>
              )}
              {item.note && <p>{item.note}</p>}
              {item.photoUrl && (
                <a className="catalog-link" href={item.photoUrl} target="_blank" rel="noreferrer">
                  View waste photo
                </a>
              )}
              {item.processingStatus === "PROCESSED" && item.processing ? (
                <div className="sorting-record">
                  <strong>Processed</strong>
                  <p>
                    Recyclable · {kg(item.processing.recyclableGrams)} · Non-recyclable ·{" "}
                    {kg(item.processing.nonRecyclableGrams)}
                  </p>
                  {item.processing.centerName && <p>Center · {item.processing.centerName}</p>}
                  {item.processing.processedAt && (
                    <p>{date.format(new Date(item.processing.processedAt))} (Dhaka)</p>
                  )}
                  {(admin || operatorView) && item.processing.notes && (
                    <p>Staff notes · {item.processing.notes}</p>
                  )}
                </div>
              ) : (
                !closed && <p>Recycling summary pending</p>
              )}
            </div>
            <strong>
              {item.actualGrams != null && "Est. "}
              {amount(item.estimatedLineMinor)}
            </strong>
          </div>
        ))}
        <div className="pickup-total">
          Estimated fee <strong>{amount(data.estimatedFeeMinor)}</strong>
        </div>
        <div className="pickup-line">
          {data.requestStatus === "COLLECTED" ? "Calculated fee" : "Final fee"}{" "}
          <strong>
            {closed && data.finalFeeMinor == null ? "Not applicable" : amount(data.finalFeeMinor)}
          </strong>
        </div>
        {data.feeReview && (
          <p className="notice bad" role="status">
            <strong>Fee requires Admin review.</strong>{" "}
            {admin
              ? "This recorded amount is outside the checkout range. Contact the Customer and escalate for review. Keep the original measurements and payment record."
              : "Checkout is unavailable for this recorded amount. Contact the Admin team with your pickup number. Do not make another payment."}
          </p>
        )}
        {!data.feeReview && data.requestStatus === "COLLECTED" && (
          <p>The Operator will confirm the calculated fee before payment.</p>
        )}
        {data.feeConfirmedAt && (
          <p>Fee confirmed · {date.format(new Date(data.feeConfirmedAt))} (Dhaka)</p>
        )}
        <div className="pickup-line">
          Payment <span className="pickup-badge">{status(data.paymentStatus ?? "UNKNOWN")}</span>
        </div>
        {!admin && !operatorView && <Checkout data={data} />}
      </section>
      {processed.length > 0 && (
        <section className="panel sorting-summary">
          <div className="review-top">
            <h3>
              <Recycle size={18} /> Recycling summary
            </h3>
            <span className="pickup-badge">
              {processed.length} of {data.items?.length} processed
            </span>
          </div>
          <div className="sorting-stats">
            <div>
              Sorted so far<strong>{kg(recovered + other)}</strong>
            </div>
            <div>
              Recyclable<strong>{kg(recovered)}</strong>
            </div>
            <div>
              Non-recyclable<strong>{kg(other)}</strong>
            </div>
          </div>
          {data.completedAt && <p>Completed · {date.format(new Date(data.completedAt))} (Dhaka)</p>}
        </section>
      )}
      <div className="pickup-fields">
        <section className="panel pickup-stack">
          <h3>
            <MapPin size={18} />
            Pickup details
          </h3>
          <p>
            {pickup?.address}
            <br />
            {[pickup?.areaName, pickup?.cityOrDistrict].filter(Boolean).join(", ")}
          </p>
          <p>
            <strong>Preferred</strong>
            <br />
            {pickup?.preferredDate} {pickup?.preferredSlotLabel}
          </p>
          <p>
            <strong>Scheduled</strong>
            <br />
            {pickup?.confirmedDate || "No confirmed date"} {pickup?.confirmedSlot}
          </p>
          <p>
            <strong>Operator</strong>
            <br />
            {operator?.name || "Unassigned"} {operator?.phone}
          </p>
          {pickup?.instructions && <p>Instructions · {pickup.instructions}</p>}
          {data.collectionStartedAt && (
            <p>
              <strong>Collection started</strong>
              <br />
              {date.format(new Date(data.collectionStartedAt))} (Dhaka)
            </p>
          )}
          {data.collectedAt && (
            <p>
              <strong>Collected</strong>
              <br />
              {date.format(new Date(data.collectedAt))} (Dhaka)
            </p>
          )}
          {data.proofUrl && (
            <a className="catalog-link" href={data.proofUrl} target="_blank" rel="noreferrer">
              View collection proof
            </a>
          )}
          {data.collectionNotes && <p>Collection notes · {data.collectionNotes}</p>}
        </section>
        <section className="panel">
          <h3>
            <Clock3 size={18} />
            Status timeline
          </h3>
          <ol className="pickup-timeline">
            {data.history?.map((event, i) => (
              <li key={i}>
                <strong>{event.event}</strong> · {status(event.to)}
                <br />
                <time dateTime={event.at}>{date.format(new Date(event.at))} (Dhaka)</time>
              </li>
            ))}
          </ol>
          {data.canCancel && <CancelPickup id={data._id} number={data.requestNumber} />}
        </section>
      </div>
    </div>
  );
}
