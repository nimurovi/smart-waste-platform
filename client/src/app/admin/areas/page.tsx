import { Dashboard } from "@/components/dashboard";

export const metadata = { title: "Service areas" };

export default function Page({ searchParams }: PageProps<"/admin/areas">) {
  return <Dashboard role="ADMIN" catalog="areas" query={searchParams} />;
}
