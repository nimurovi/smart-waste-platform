import { Dashboard } from "@/components/dashboard";
export const metadata = { title: "Assigned requests" };
export default function Page({ searchParams }: PageProps<"/operator/requests">) {
  return <Dashboard role="OPERATOR" assigned="list" query={searchParams} />;
}
