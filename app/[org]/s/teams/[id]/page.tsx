import { notFound } from "next/navigation";
import { TeamSpace } from "@/components/betelos/teams/TeamSpace";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { teamSpaceVM } from "@/lib/db/teams";

/** Simple app › Teams › Team space (mockups WT03, WT05, WT10–WT12, HP06, HP07): ?tab= overview, standup, checkin, backlog, rhythm, charter. */
export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org, id } = await params;
  const ctx = await getCtx(org);
  const [vm, info] = await Promise.all([teamSpaceVM(ctx, id), pageInfo(ctx, "s/teams", {})]);
  if (!vm) notFound();
  return <TeamSpace vm={vm} help={info.page?.help ?? null} />;
}
