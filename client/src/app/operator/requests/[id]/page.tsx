import { Dashboard } from "@/components/dashboard";
export const metadata = { title: "Manage pickup" };
export default function Page({ params, searchParams }: PageProps<"/operator/requests/[id]">) {
  return <Dashboard role="OPERATOR" assigned={params} query={searchParams} />;
}
