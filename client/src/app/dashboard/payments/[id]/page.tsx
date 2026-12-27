import { Dashboard } from "@/components/dashboard";
export const metadata = { title: "Payment details" };
export default function Page({ searchParams, params }: PageProps<"/dashboard/payments/[id]">) {
  return <Dashboard role="CUSTOMER" payments={params} query={searchParams} />;
}
