import { Dashboard } from "@/components/dashboard";

export const metadata = { title: "Waste categories" };

export default function Page({ searchParams }: PageProps<"/admin/categories">) {
  return <Dashboard role="ADMIN" catalog="categories" query={searchParams} />;
}
