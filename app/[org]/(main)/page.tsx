import { redirect } from "next/navigation";
import { getCtx } from "@/lib/db/context";

/** Landing: leaders open on Home › Organization, everyone else on My dashboard (prototype homeFor). */
export default async function OrgIndex({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  redirect(ctx.actor.isAdmin || ctx.actor.leadOf.length > 0 ? `/${org}/home?tab=organization` : `/${org}/home`);
}
