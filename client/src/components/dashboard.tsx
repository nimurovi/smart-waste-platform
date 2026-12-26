import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, CircleCheckBig, LayoutGrid, Leaf, ListChecks, UserRound } from "lucide-react";
import { AccessError, privateApi, dashboards, type Overview, type Role } from "@/lib/access";
import { requireUser } from "@/lib/current-user";
import { Brand, Waiting } from "./brand";
import { Logout } from "./account-actions";
import { Profile } from "./profile";
import { RequestList } from "./request-list";

type Options = {
  role: Role;
  profile?: boolean;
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
  const metrics = [
    { label: role === "OPERATOR" ? "Total assigned" : "Total requests", value: total, Icon: ListChecks },
    { label: role === "OPERATOR" ? "Awaiting schedule" : "Pending review",
      value: counts[role === "OPERATOR" ? "APPROVED" : "REQUESTED"] ?? 0, Icon: Leaf },
    { label: "Scheduled", value: counts.SCHEDULED ?? 0, Icon: CalendarDays },
    { label: "Completed", value: counts.COMPLETED ?? 0, Icon: CircleCheckBig },
  ];
  return <>
    <div className="metrics">
      {metrics.map(({ label, value, Icon }) => <div key={label} className="metric">
        <Icon aria-hidden="true" size={21}/><p>{label}</p><strong>{value}</strong>
      </div>)}
    </div>
    <RequestList initial={recent} counts={counts} total={total} />
  </>;
}

async function Protected({ role, profile, query }: Options) {
  const { token, viewer } = await requireUser(role);
  const { welcome, saved } = await query;
  return <div className="workspace">
    <aside>
      <Brand />
      <nav aria-label="Account">
        <Link aria-current={!profile ? "page" : undefined} href={dashboards[role]}><LayoutGrid size={18}/>Overview</Link>
        {role === "CUSTOMER" && <Link aria-current={profile ? "page" : undefined} href="/dashboard/profile">
          <UserRound size={18}/> Profile</Link>}
      </nav>
      <Logout />
    </aside>
    <main className="workspace-body">
      <header className="account-heading">
        <div><p className="kicker">{labels[role]} dashboard</p>
          <h1>{profile ? "My profile" : "Collection overview"}</h1>
        </div>
        <details className="account-menu">
          <summary aria-label="Account menu">{viewer.name.trim()[0]?.toUpperCase() || "U"}</summary>
          <div><strong>{viewer.name}</strong><p>{viewer.email}</p>
            {role === "CUSTOMER" && <Link href="/dashboard/profile">Profile</Link>}
            <Logout />
          </div>
        </details>
      </header>
      {profile && saved === "1" && <p role="status" className="notice">Your profile was saved.</p>}
      {!profile && (welcome === "new" || welcome === "back") && <p role="status" className="notice">
        {welcome === "new" ? "Account created. Welcome, " : "Welcome back, "}{viewer.name}!
      </p>}
      {profile ? <Profile viewer={viewer}/> : <Statistics token={token} role={role}/>}
    </main>
  </div>;
}

export function Dashboard(props: Options) {
  return <Suspense fallback={<Waiting />}><Protected {...props}/></Suspense>;
}
