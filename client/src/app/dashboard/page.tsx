import { Dashboard } from "@/components/dashboard";

export const metadata = { title: "Dashboard" };

export default function Page({ searchParams }: PageProps<"/dashboard">) {
  return <Dashboard role="CUSTOMER" query={searchParams} />;
}
