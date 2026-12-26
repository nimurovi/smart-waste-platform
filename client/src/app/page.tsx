import "@/components/catalog/catalog.css";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Recycle } from "lucide-react";
import { Entrance, Waiting } from "@/components/brand";
import { currentUser } from "@/lib/current-user";
import { dashboards } from "@/lib/access";

async function HomeActions() {
  const session = await currentUser();
  return (
    <div className="home-actions">
      {(!session || session.viewer.role === "CUSTOMER") && (
        <Link className="btn primary" href={session ? "/dashboard/request-pickup" : "/login"}>
          Request Waste Pickup <ArrowRight size={18} />
        </Link>
      )}
      {session ? (
        <Link
          className={session.viewer.role === "CUSTOMER" ? "btn outline-btn" : "btn primary"}
          href={dashboards[session.viewer.role]}
        >
          Open dashboard <ArrowRight size={18} />
        </Link>
      ) : (
        <>
          <Link className="btn outline-btn" href="/register">
            Create account <ArrowRight size={18} />
          </Link>
          <Link className="btn outline-btn" href="/login">
            Log in
          </Link>
        </>
      )}
    </div>
  );
}
export default function Home() {
  return (
    <Entrance>
      <div className="home-copy">
        <p className="kicker">
          <Recycle size={19} /> Collection &amp; recycling
        </p>
        <h1>
          A cleaner city
          <br />
          starts <em>at home.</em>
        </h1>
        <p className="description">
          Keep track of waste pickups and recycling for your home or business, all in one place.
        </p>
        <Suspense fallback={<Waiting />}>
          <HomeActions />
        </Suspense>
        <Link className="catalog-link home-materials" href="/waste-categories">
          Browse waste categories <ArrowRight size={17} />
        </Link>
      </div>
    </Entrance>
  );
}
