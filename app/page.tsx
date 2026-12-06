import { SiteHeader, Hero, FeatureGrid, Steps, CtaBand, SiteFooter, DemoButton } from "@/components/betelos";
import { getStrings } from "@/lib/db/context";
import { currentUser, userOrgs } from "@/lib/db/auth";

export const dynamic = "force-dynamic";

/** Public landing page. All text comes from ui_strings. */
export default async function Landing() {
  const [t, user] = await Promise.all([getStrings(""), currentUser()]);
  const first = user ? (await userOrgs(user.id))[0] : null;
  const demo = <DemoButton label={t["landing.demo"] ?? ""} />;
  return (
    <>
      <SiteHeader t={t} appHref={first ? `/${first.slug}/home` : null} />
      <Hero t={t} demo={demo} />
      <FeatureGrid t={t} />
      <Steps t={t} />
      <CtaBand t={t} demo={demo} />
      <SiteFooter t={t} />
    </>
  );
}
