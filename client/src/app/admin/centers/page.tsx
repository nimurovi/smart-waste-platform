import { Dashboard } from "@/components/dashboard";

export const metadata = { title: "Recycling centers" };

export default function Page({ searchParams }: PageProps<"/admin/centers">) {
  return <Dashboard role="ADMIN" catalog="centers" query={searchParams} />;
}
