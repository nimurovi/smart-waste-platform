import { PublicPage } from "@/components/public/public-page";
import Link from "next/link";
import { Leaf } from "lucide-react";


export const metadata = { title: "About Us" };

export default function Page() {
  return (
    <PublicPage>
      <main className="sw-hero sw-about">
        <div className="sw-intro">
          <p className="kicker"><Leaf size={19} aria-hidden />About us</p>
          <h1>Where does your <em>waste go?</em></h1>
          <p className="description">
            SmartWaste helps households and businesses arrange a pickup and follow their
            materials through collection and sorting.
          </p>
          <p className="description">
            Your operator weighs each material and records how much can be recycled.
            Open your completed request to see the results and decide what to separate next time.
          </p>
          <Link className="btn primary" href="/services">Explore Services</Link>
        </div>
        <div className="sw-scene">
          <div className="sw-picture" role="img" aria-label="A recycling truck collecting neighborhood waste" />
        </div>
      </main>
    </PublicPage>
  );
}
