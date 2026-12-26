import { Dashboard } from "@/components/dashboard";
export const metadata = { title: "Request details" };
export default function Page({ searchParams, params }: PageProps<"/dashboard/requests/[id]">) {
  return <Dashboard role="CUSTOMER" pickup={params} query={searchParams} />;
}
