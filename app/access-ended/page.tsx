import { SiteHeader, AccessEnded } from "@/components/betelos";
import { getStrings } from "@/lib/db/context";
import { isDemoSlug } from "@/lib/db/demo";

export const dynamic = "force-dynamic";

/** F13: the organisation's access for this person ended on a date. */
export default async function AccessEndedPage({ searchParams }: { searchParams: Promise<{ org?: string; until?: string }> }) {
  const [t, sp] = await Promise.all([getStrings(), searchParams]);
  const org = (sp.org ?? "").slice(0, 64);
  return (<><SiteHeader t={t} appHref={null} /><AccessEnded t={t} org={org} until={(sp.until ?? "").slice(0, 10)} demo={await isDemoSlug(org)} /></>);
}
