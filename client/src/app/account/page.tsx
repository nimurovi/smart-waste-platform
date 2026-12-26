import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Waiting } from "@/components/brand";
import { requireUser } from "@/lib/current-user";
import { dashboards } from "@/lib/access";

async function Destination({ searchParams }: PageProps<"/account">) {
  const { viewer } = await requireUser();
  const { welcome } = await searchParams;
  const suffix = welcome === "new" ? "?welcome=new" : welcome === "back" ? "?welcome=back" : "";
  return redirect(dashboards[viewer.role] + suffix);
}

export default function Page(props: PageProps<"/account">) {
  return <Suspense fallback={<Waiting />}><Destination {...props} /></Suspense>;
}
