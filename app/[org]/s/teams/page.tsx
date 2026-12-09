import { AllTeams } from "@/components/betelos/teams/AllTeams";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { allTeamsVM } from "@/lib/db/teams";

/** Simple app › Teams › All teams (mockups WT02, WT01): ?view=coverage shows coverage of company key results by teams. */
export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const [vm, info] = await Promise.all([allTeamsVM(ctx), pageInfo(ctx, "s/teams", {})]);
  return <AllTeams vm={vm} kicker={ctx.org.name} help={info.page?.help ?? null} />;
}
