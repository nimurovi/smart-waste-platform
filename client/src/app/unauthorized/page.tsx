import Link from "next/link";
import { Entrance } from "@/components/brand";

export const metadata = { title: "Unauthorized access" };

export default function Page() {
  return <Entrance><div className="auth-form">
    <h1>Unauthorized access</h1>
    <p className="description">Your session may have expired. Log in again to open your account.</p>
    <div className="home-actions">
      <Link className="btn primary" href="/login">Log in</Link>
      <Link className="btn outline-btn" href="/">Return home</Link>
    </div>
  </div></Entrance>;
}
