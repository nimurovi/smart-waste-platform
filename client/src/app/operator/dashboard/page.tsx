import { Dashboard } from "@/components/dashboard";

export const metadata = { title: "Dashboard" };

export default function Page({ searchParams }: PageProps<"/operator/dashboard">) {
  return <Dashboard role="OPERATOR" query={searchParams} />;
}
