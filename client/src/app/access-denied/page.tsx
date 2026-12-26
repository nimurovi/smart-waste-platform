import Link from "next/link";
import { Entrance } from "@/components/brand";
import { Logout } from "@/components/account-actions";

export const metadata = { title: "Access denied" };

export default function Page() {
  return <Entrance><div className="auth-form">
    <h1>Access denied</h1>
    <p className="description">Your account cannot open this page. Return to your own dashboard or sign out to switch accounts.</p>
    <div className="home-actions"><Link className="btn primary" href="/account">My dashboard</Link><Logout /></div>
  </div></Entrance>;
}
