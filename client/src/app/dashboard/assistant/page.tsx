import { Dashboard } from "@/components/dashboard";

export const metadata = { title: "EcoBot · Waste assistant" };

export default function Page({ searchParams }: PageProps<"/dashboard/assistant">) {
  return <Dashboard role="CUSTOMER" assistant query={searchParams} />;
}
