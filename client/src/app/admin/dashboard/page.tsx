import { Dashboard } from "@/components/dashboard";

export const metadata = { title: "Dashboard" };

export default function Page({ searchParams }: PageProps<"/admin/dashboard">) {
  return <Dashboard role="ADMIN" query={searchParams} />;
}
