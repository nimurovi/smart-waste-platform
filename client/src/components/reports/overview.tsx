import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowUpRight,
  CalendarDays,
  CircleCheckBig,
  ClipboardList,
  Clock3,
  CreditCard,
  Recycle,
  Scale,
  Truck,
  UserRound,
  UsersRound,
} from "lucide-react";
import { AccessError, dashboards, privateApi, type Role } from "@/lib/access";
import { price } from "../catalog/types";
import { RequestList } from "../request-list";
import { count, kg, type Report } from "./types";
import { Distribution, Monthly } from "./charts";
import { Locations } from "./locations";

export function ReportLoading() {
  return (
    <div role="status" aria-busy="true" className="panel report-wait">
      <span className="loading loading-spinner" />
      Loading dashboard data…
    </div>
  );
}

function Metrics({ role, data }: { role: Role; data: Report }) {
  const op = role === "OPERATOR",
    admin = role === "ADMIN";
  const metrics = [
    {
      label: op ? "Total assigned" : "Total requests",
      value: count(data.total),
      Icon: ClipboardList,
    },
    {
      label: op ? "New assignments" : "Pending review",
      value: count(data.counts[op ? "APPROVED" : "REQUESTED"] ?? 0),
      Icon: Clock3,
    },
    { label: "Scheduled", value: count(data.counts.SCHEDULED ?? 0), Icon: CalendarDays },
    ...(op ? [{ label: "Collected", value: count(data.counts.COLLECTED ?? 0), Icon: Truck }] : []),
    { label: "Completed", value: count(data.counts.COMPLETED ?? 0), Icon: CircleCheckBig },
    ...(admin
      ? [
          { label: "Customers", value: count(data.customerCount ?? 0), Icon: UserRound },
          { label: "Operators", value: count(data.operatorCount ?? 0), Icon: UsersRound },
        ]
      : []),
    { label: "Total collected", value: kg(data.collectedGrams), Icon: Scale },
    ...(admin
      ? [{ label: "Recycled weight", value: kg(data.recyclableGrams ?? 0), Icon: Recycle }]
      : []),
    ...(!op
      ? [
          {
            label: admin ? "Revenue · Sandbox" : "Total paid · Sandbox",
            value: price((admin ? data.totalRevenueMinor : data.totalPaidMinor) ?? 0),
            Icon: CreditCard,
          },
        ]
      : []),
  ];
  return (
    <dl className="report-cards">
      {metrics.map(({ label, value, Icon }) => (
        <div key={label}>
          <dt>
            <Icon size={18} aria-hidden="true" />
            {label}
          </dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
const actions = {
  ADMIN: [
    ["Review pending", "/admin/requests?status=REQUESTED"],
    ["Manage Operators", "/admin/operators"],
  ],
  OPERATOR: [
    ["Awaiting schedule", "/operator/requests?status=APPROVED"],
    ["Assigned requests", "/operator/requests"],
    ["Recycling", "/operator/recycling"],
  ],
  CUSTOMER: [
    ["Request pickup", "/dashboard/request-pickup"],
    ["Payment history", "/dashboard/payments"],
  ],
};
export async function Statistics({ role, token }: { role: Role; token: string }) {
  let data: Report;
  try {
    data = await privateApi<Report>("/dashboards/" + role.toLowerCase(), token);
  } catch (error) {
    if (error instanceof AccessError && error.status === 401) redirect("/login");
    if (error instanceof AccessError && error.status === 403) redirect("/access-denied");
    return (
      <div role="alert" className="panel">
        We couldn’t load your dashboard.{" "}
        <a href={dashboards[role]} className="catalog-link">
          Reload this page
        </a>
      </div>
    );
  }
  const { counts, total, recent } = data;
  const admin = role === "ADMIN",
    operator = role === "OPERATOR";
  return (
    <div className="reports">
      <div className="report-actions">
        <span>
          {admin ? "Platform totals" : operator ? "Your assignments" : "Your pickups"} · All time
        </span>
        <div>
          {actions[role].map(([title, href]) => (
            <Link className="catalog-link" href={href} key={title} prefetch={false}>
              {title}
              <ArrowUpRight size={15} />
            </Link>
          ))}
        </div>
      </div>
      <Metrics role={role} data={data} />
      {role !== "CUSTOMER" && (
        <Monthly
          collections={data.collections ?? []}
          submissions={data.submissions}
          revenue={data.revenue}
          admin={admin}
        />
      )}
      <Distribution
        counts={counts}
        categories={data.categories}
        processed={
          admin
            ? { recyclable: data.recyclableGrams ?? 0, other: data.nonRecyclableGrams ?? 0 }
            : undefined
        }
      />
      {admin && <Locations areas={data.areas ?? []} centers={data.centers ?? []} />}
      <RequestList
        operator={operator}
        customer={role === "CUSTOMER"}
        initial={recent}
        counts={counts}
        total={total}
      />
    </div>
  );
}
