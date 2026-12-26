import { Dashboard } from "@/components/dashboard";
export const metadata = { title: "Request pickup" };
export default function Page({ searchParams }: PageProps<"/dashboard/request-pickup">) {
  return <Dashboard role="CUSTOMER" pickup="new" query={searchParams} />;
}
