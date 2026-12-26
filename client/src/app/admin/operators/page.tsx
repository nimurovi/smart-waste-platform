import { Dashboard } from "@/components/dashboard";

export const metadata = { title: "Operators" };

export default function Page({ searchParams }: PageProps<"/admin/operators">) {
  return <Dashboard role="ADMIN" operators query={searchParams} />;
}
