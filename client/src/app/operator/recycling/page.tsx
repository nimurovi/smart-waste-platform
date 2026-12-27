import { Dashboard } from "@/components/dashboard";
export const metadata = { title: "Recycling" };
export default function Page({ searchParams }: PageProps<"/operator/recycling">) {
  return <Dashboard role="OPERATOR" assigned="recycling" query={searchParams} />;
}
