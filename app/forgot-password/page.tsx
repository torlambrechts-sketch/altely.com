import { SiteHeader, ForgotForm } from "@/components/betelos";
import { getStrings } from "@/lib/db/context";

export const dynamic = "force-dynamic";

export default async function Forgot() {
  const t = await getStrings("");
  return (<><SiteHeader t={t} appHref={null} /><ForgotForm t={t} /></>);
}
