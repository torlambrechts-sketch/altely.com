import { ssoEnabled } from "@/lib/auth/oidc";
import { redirect } from "next/navigation";
import { SiteHeader, SignInForm } from "@/components/betelos";
import { getStrings } from "@/lib/db/context";
import { currentUser, userOrgs } from "@/lib/db/auth";
import { safeNext } from "@/lib/auth/password";

export const dynamic = "force-dynamic";

export default async function SignIn({ searchParams }: { searchParams: Promise<{ next?: string; sso?: string }> }) {
  const [t, user, sp] = await Promise.all([getStrings(), currentUser(), searchParams]);
  const next = safeNext(sp.next) ?? "";
  if (user) {
    const first = (await userOrgs(user.id))[0];
    redirect(next || (first ? `/${first.slug}/home` : "/"));
  }
  return (<><SiteHeader t={t} appHref={null} /><SignInForm t={t} next={next} sso={ssoEnabled()} ssoFailed={sp.sso === "failed"} /></>);
}
