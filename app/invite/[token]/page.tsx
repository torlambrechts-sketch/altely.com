import { SiteHeader, InviteForm } from "@/components/betelos";
import { getStrings } from "@/lib/db/context";
import { inviteDetails } from "@/lib/db/authPages";

export const dynamic = "force-dynamic";

export default async function Invite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [t, invite] = await Promise.all([getStrings(""), inviteDetails(token)]);
  return (<><SiteHeader t={t} appHref={null} /><InviteForm t={t} token={token} invite={invite} /></>);
}
