import { EcoChat } from "./assistant/chat";
import "./assistant/chat.css";
import { Statistics, ReportLoading } from "./reports/overview";
import "./reports/reports.css";
import "./payments/payments.css";
import { Payments, type PaymentPage } from "./payments/pages";
import { CreditCard, MessagesSquare } from "lucide-react";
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
import { ListLoading } from "./feedback/activity";
import { Suspense } from "react";
import Link from "next/link";
import { Recycle, LayoutGrid, UserRound, UsersRound } from "lucide-react";
import { dashboards, type Role } from "@/lib/access";
import { requireUser } from "@/lib/current-user";
import { Brand, Waiting } from "./brand";
import { Logout } from "./account-actions";
import { OperatorDirectory } from "./operators/directory";
import { FirstPassword } from "./operators/first-password";
import { AccountAvatar } from "./account-avatar";
import { Profile } from "./profile";

type Options = {
  role: Role;
  assigned?: AssignmentPage;
  payments?: PaymentPage;
  profile?: boolean;
  assistant?: boolean;
  pickup?: PickupPage;
  operators?: boolean;
  requests?: boolean;
  catalog?: Kind;
  query: Promise<Record<string, string | string[] | undefined>>;
};
const labels = { ADMIN: "Admin", CUSTOMER: "Customer", OPERATOR: "Operator" };

async function Protected({
  role,
  assigned,
  payments,
  profile,
  assistant,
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
  const title = assistant
    ? "EcoBot"
    : payments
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
              !assistant &&
              !payments &&
              !assigned &&
              !profile &&
              !operators &&
              !requests &&
              !catalog &&
              !pickup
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
              <Link href="/dashboard/assistant" aria-current={assistant ? "page" : undefined}>
                <MessagesSquare size={18} /> EcoBot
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
                <AccountAvatar name={viewer.name} version={viewer.photoVersion} />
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
        {!assistant &&
          !payments &&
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
        <Suspense
          key={JSON.stringify([
            title, params.page, params.search, params.status, params.sort, params.sortOrder,
            params.order, params.payment, params.feeReview, params.review,
          ])}
          fallback={<ListLoading title={title} />}
        >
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
          ) : assistant && role === "CUSTOMER" ? (
            <EcoChat key={viewer.id} />
          ) : profile ? (
            <Profile viewer={viewer} key={viewer.id} />
          ) : (
            <Suspense fallback={<ReportLoading />}>
              <Statistics token={token} role={role} />
            </Suspense>
          )}
        </Suspense>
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
