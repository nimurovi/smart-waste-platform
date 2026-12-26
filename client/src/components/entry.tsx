import { Suspense } from "react";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/current-user";
import { dashboards } from "@/lib/access";
import { Entrance, Waiting } from "./brand";
import { AuthForm } from "./auth-form";

type Options = { register: boolean; query: Promise<Record<string, string | string[] | undefined>> };

async function CheckSession({ register, query }: Options) {
  const session = await currentUser();
  if (session) redirect(dashboards[session.viewer.role]);
  const { error, loggedOut, passwordSet } = await query;
  const notice =
    error === "account_not_linked"
      ? "Use the sign-in method you used to create this account."
      : error
        ? "Google login did not finish. Please try again."
        : passwordSet === "1"
          ? "Password changed. Log in with your new password."
          : loggedOut === "1"
            ? "You have logged out."
            : "";
  return <AuthForm register={register} notice={notice} oauthError={!!error} />;
}

export default function Entry(props: Options) {
  return (
    <Entrance>
      <Suspense fallback={<Waiting />}>
        <CheckSession {...props} />
      </Suspense>
    </Entrance>
  );
}
