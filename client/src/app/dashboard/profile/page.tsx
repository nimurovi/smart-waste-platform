import { Dashboard } from "@/components/dashboard";

export const metadata = { title: "Profile" };

export default function Page({ searchParams }: PageProps<"/dashboard/profile">) {
  return <Dashboard role="CUSTOMER" query={searchParams} profile />;
}
