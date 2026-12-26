import { Dashboard } from "@/components/dashboard";
export const metadata = { title: "My requests" };
export default function Page({ searchParams }: PageProps<"/dashboard/requests">) {
  return <Dashboard role="CUSTOMER" pickup="history" query={searchParams} />;
}
