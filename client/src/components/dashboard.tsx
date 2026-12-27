import "./payments/payments.css";
import { Payments, type PaymentPage } from "./payments/pages";
import { price } from "./catalog/types";
import { CreditCard } from "lucide-react";
import "./assignments/assignments.css";
import "./recycling/recycling.css";
import { Assignments, type AssignmentPage } from "./assignments/pages";
import "./review/review.css";
import { ReviewDirectory } from "./review/directory";
import { Inbox } from "./review/inbox";
import "./pickup/pickup.css";
import { PickupPageBody, type PickupPage } from "./pickup/pages";
import { ClipboardList, CirclePlus } from "lucide-react";
import "./operators/operators.css";
import "./catalog/catalog.css";
import { CatalogDirectory } from "./catalog/directory";
import { catalogs, kinds, type Kind } from "./catalog/types";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Recycle,
  CalendarDays,
  Truck,
  CircleCheckBig,
  LayoutGrid,
  Leaf,
  ListChecks,
  UserRound,
  UsersRound,
} from "lucide-react";
import { AccessError, privateApi, dashboards, type Overview, type Role } from "@/lib/access";
import { requireUser } from "@/lib/current-user";
import { Brand, Waiting } from "./brand";
import { Logout } from "./account-actions";
import { OperatorDirectory } from "./operators/directory";
import { FirstPassword } from "./operators/first-password";
import { Profile } from "./profile";
import { RequestList } from "./request-list";

type Options = {
  role: Role;
  assigned?: AssignmentPage;
  payments?: PaymentPage;
  profile?: boolean;
  pickup?: PickupPage;
  operators?: boolean;
  requests?: boolean;
  catalog?: Kind;
  query: Promise<Record<string, string | string[] | undefined>>;
};
const labels = { ADMIN: "Admin", CUSTOMER: "Customer", OPERATOR: "Operator" };

async function Statistics({ role, token }: { role: Role; token: string }) {
  let data: Overview;
  try {
    data = await privateApi<Overview>("/dashboards/" + role.toLowerCase(), token);
  } catch (error) {
    if (error instanceof AccessError && error.status === 401) redirect("/login");
    if (error instanceof AccessError && error.status === 403) redirect("/access-denied");
    throw error;
  }
  const { total, recent, counts } = data;
  const isOperator = role === "OPERATOR";
  const metrics = [
    {
      label: role === "OPERATOR" ? "Total assigned" : "Total requests",
      value: total,
      Icon: ListChecks,
    },
    {
      label: role === "OPERATOR" ? "New assignments" : "Pending review",
      value: counts[role === "OPERATOR" ? "APPROVED" : "REQUESTED"] ?? 0,
      Icon: Leaf,
    },
    { label: "Scheduled", value: counts.SCHEDULED ?? 0, Icon: CalendarDays },
    ...(isOperator ? [{ label: "Collected", value: counts.COLLECTED ?? 0, Icon: Truck }] : []),
    { label: "Completed", value: counts.COMPLETED ?? 0, Icon: CircleCheckBig },
  ];
  return (
    <>
      <div className={isOperator ? "metrics operator-metrics" : "metrics"}>
        {metrics.map(({ label, value, Icon }) => (
          <div key={label} className="metric">
            <Icon aria-hidden="true" size={21} />
            <p>{label}</p>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      {role === "ADMIN" && (
        <Link className="team-shortcut" href="/admin/operators">
          <UsersRound size={21} /> Total Operators <strong>{data.operatorCount}</strong>
          <span>Manage Operators →</span>
        </Link>
      )}
      {role === "ADMIN" && (
        <Link className="catalog-link review-shortcut" href="/admin/requests?status=REQUESTED">
          Review pending requests →
        </Link>
      )}
      {isOperator && (
        <div className="assignment-shortcuts">
          <Link className="catalog-link" href="/operator/requests?status=APPROVED">
            Awaiting schedule ({counts.APPROVED ?? 0}) →
          </Link>
          <Link className="catalog-link" href="/operator/requests">
            All assigned requests →
          </Link>
        </div>
      )}
      {role === "CUSTOMER" && (
        <Link className="pay-total" prefetch={false} href="/dashboard/payments">
          <CreditCard size={22} />
          Total paid · Sandbox<strong>{price(data.totalPaidMinor ?? 0)}</strong>
        </Link>
      )}
      <RequestList
        operator={isOperator}
        customer={role === "CUSTOMER"}
        initial={recent}
        counts={counts}
        total={total}
      />
    </>
  );
}

async function Protected({
  role,
  assigned,
  payments,
  profile,
  operators,
  requests,
  catalog,
  pickup,
  query,
}: Options) {
  const { token, viewer } = await requireUser(role);
  const params = await query;
  const { welcome, saved } = params;
  const recycling = assigned === "recycling" || (assigned && params.from === "recycling");
  const title = payments
    ? payments === "history"
      ? "Payments"
      : "Payment details"
    : assigned
      ? assigned === "list"
        ? "Assigned requests"
        : assigned === "recycling"
          ? "Recycling"
          : "Manage pickup"
      : requests
        ? params.review
          ? "Review pickup"
          : "Collection requests"
        : pickup
          ? pickup === "new"
            ? "Request pickup"
            : pickup === "history"
              ? "My requests"
              : "Request details"
          : catalog
            ? catalogs[catalog].title
            : operators
              ? "Operators"
              : profile
                ? "My profile"
                : viewer.mustChangePassword
                  ? "Set your password"
                  : "Collection overview";
  return (
    <div className="workspace">
      <aside>
        <Brand />
        <nav aria-label="Account">
          <Link
            aria-current={
              !payments && !assigned && !profile && !operators && !requests && !catalog && !pickup
                ? "page"
                : undefined
            }
            href={dashboards[role]}
          >
            <LayoutGrid size={18} />
            Overview
          </Link>
          {role === "OPERATOR" && (
            <>
              <Link
                href="/operator/requests"
                aria-current={assigned && !recycling ? "page" : undefined}
              >
                <ClipboardList size={18} />
                Assigned requests
              </Link>
              <Link href="/operator/recycling" aria-current={recycling ? "page" : undefined}>
                <Recycle size={18} /> Recycling
              </Link>
            </>
          )}
          {role === "ADMIN" && (
            <Link href="/admin/requests" aria-current={requests ? "page" : undefined}>
              <ClipboardList size={18} />
              Requests
            </Link>
          )}
          {role === "ADMIN" && (
            <Link aria-current={operators ? "page" : undefined} href="/admin/operators">
              <UsersRound size={18} /> Operators
            </Link>
          )}
          {role === "ADMIN" &&
            kinds.map((key) => {
              const { icon: Icon, title } = catalogs[key];
              return (
                <Link
                  key={key}
                  href={"/admin/" + key}
                  aria-current={catalog === key ? "page" : undefined}
                >
                  <Icon size={18} />
                  {key === "categories" ? "Categories" : title}
                </Link>
              );
            })}
          {role === "CUSTOMER" && (
            <>
              <Link
                href="/dashboard/request-pickup"
                aria-current={pickup === "new" ? "page" : undefined}
              >
                <CirclePlus size={18} />
                Request pickup
              </Link>
              <Link
                href="/dashboard/requests"
                aria-current={pickup && pickup !== "new" ? "page" : undefined}
              >
                <ClipboardList size={18} />
                My requests
              </Link>
              <Link
                prefetch={false}
                href="/dashboard/payments"
                aria-current={payments ? "page" : undefined}
              >
                <CreditCard size={18} />
                Payments
              </Link>
              <Link aria-current={profile ? "page" : undefined} href="/dashboard/profile">
                <UserRound size={18} /> Profile
              </Link>
            </>
          )}
        </nav>
        <Logout />
      </aside>
      <main className="workspace-body">
        <header className="account-heading">
          <div>
            <p className="kicker">{labels[role]} dashboard</p>
            <h1>{title}</h1>
          </div>
          <div className="account-tools">
            {!viewer.mustChangePassword && <Inbox role={role} key={viewer.id} />}
            <details className="account-menu">
              <summary aria-label="Account menu">
                {viewer.name.trim()[0]?.toUpperCase() || "U"}
              </summary>
              <div>
                <strong>{viewer.name}</strong>
                <p>{viewer.email}</p>
                {role === "CUSTOMER" && <Link href="/dashboard/profile">Profile</Link>}
                <Logout />
              </div>
            </details>
          </div>
        </header>
        {profile && saved === "1" && (
          <p role="status" className="notice">
            Your profile was saved.
          </p>
        )}
        {!payments &&
          !assigned &&
          !requests &&
          !operators &&
          !profile &&
          !catalog &&
          !pickup &&
          (welcome === "new" || welcome === "back") && (
            <p role="status" className="notice">
              {welcome === "new" ? "Account created. Welcome, " : "Welcome back, "}
              {viewer.name}!
            </p>
          )}
        {viewer.mustChangePassword ? (
          <FirstPassword />
        ) : assigned && role === "OPERATOR" ? (
          <Assignments token={token} page={assigned} params={params} />
        ) : requests && role === "ADMIN" ? (
          <ReviewDirectory token={token} params={params} />
        ) : catalog && role === "ADMIN" ? (
          <CatalogDirectory token={token} kind={catalog} params={params} />
        ) : operators && role === "ADMIN" ? (
          <OperatorDirectory token={token} params={params} />
        ) : pickup && role === "CUSTOMER" ? (
          <PickupPageBody page={pickup} token={token} viewer={viewer} />
        ) : payments && role === "CUSTOMER" ? (
          <Payments page={payments} token={token} query={params.page} />
        ) : profile ? (
          <Profile viewer={viewer} />
        ) : (
          <Statistics token={token} role={role} />
        )}
      </main>
    </div>
  );
}

export function Dashboard(props: Options) {
  return (
    <Suspense fallback={<Waiting />}>
      <Protected {...props} />
    </Suspense>
  );
}
