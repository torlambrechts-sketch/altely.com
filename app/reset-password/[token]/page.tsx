import { SiteHeader, ResetForm } from "@/components/betelos";
import { getStrings } from "@/lib/db/context";
import { checkToken } from "@/lib/db/authPages";

export const dynamic = "force-dynamic";

export default async function Reset({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [t, valid] = await Promise.all([getStrings(""), checkToken("reset", token)]);
  return (<><SiteHeader t={t} appHref={null} /><ResetForm t={t} token={token} valid={!!valid} /></>);
}
