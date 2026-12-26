import Entry from "@/components/entry";
export const metadata = { title: "Create account" };

export default function Page({ searchParams }: PageProps<"/register">) {
  return <Entry register={true} query={searchParams} />;
}
