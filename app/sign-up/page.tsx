import { redirect } from "next/navigation";
import { SiteHeader, SignUpForm } from "@/components/betelos";
import { getStrings } from "@/lib/db/context";
import { currentUser, userOrgs } from "@/lib/db/auth";

export const dynamic = "force-dynamic";

export default async function SignUp() {
  const [t, user] = await Promise.all([getStrings(""), currentUser()]);
  if (user) {
    const first = (await userOrgs(user.id))[0];
    if (first) redirect(`/${first.slug}/home`);
  }
  return (<><SiteHeader t={t} appHref={null} /><SignUpForm t={t} /></>);
}
