import { Dashboard } from "@/components/dashboard";

export const metadata = { title: "Manage requests" };

export default function Page({ searchParams }: PageProps<"/admin/requests">) {
  return <Dashboard role="ADMIN" requests query={searchParams} />;
}
