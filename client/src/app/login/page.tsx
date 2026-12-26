import Entry from "@/components/entry";
export const metadata = { title: "Log in" };

export default function Page({ searchParams }: PageProps<"/login">) {
  return <Entry register={false} query={searchParams} />;
}
