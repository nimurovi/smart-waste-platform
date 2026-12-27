import { cache, Suspense } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { currentUser } from "@/lib/current-user";
import { navbarAccount } from "@/lib/public-navigation";
import { PublicNavbar } from "./public-navbar";
import "./public.css";

// React shares this lookup between the header and the pickup button for one request.
const readAccount = cache(async () => {
  const session = await currentUser();
  return navbarAccount(session?.viewer ?? null);
});

async function HeaderContent() {
  return <PublicNavbar account={await readAccount()} />;
}

export function SiteHeader() {
  return (
    <Suspense fallback={<PublicNavbar account={undefined} />}>
      <HeaderContent />
    </Suspense>
  );
}

async function PickupLink() {
  const account = await readAccount();
  const staff = account && account.role !== "CUSTOMER";
  const target = staff ? account.dashboardHref : account ? "/dashboard/request-pickup" : "/login";
  return (
    <Link className="btn primary" href={target}>
      {staff ? "Open dashboard" : "Request Waste Pickup"}
      <ArrowRight aria-hidden size={18} />
    </Link>
  );
}

export function PickupAction() {
  return (
    <Suspense fallback={<span className="sw-loading" role="status">Checking account…</span>}>
      <PickupLink />
    </Suspense>
  );
}
