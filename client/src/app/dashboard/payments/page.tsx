import { Dashboard } from "@/components/dashboard";
export const metadata = { title: "Payments" };
export default function Page({ searchParams }: PageProps<"/dashboard/payments">) {
  return <Dashboard role="CUSTOMER" payments="history" query={searchParams} />;
}
