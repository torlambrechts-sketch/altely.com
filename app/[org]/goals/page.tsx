import { PageHeader, GoalsView } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { fill } from "@/lib/domain/format";
import { goalsVM } from "@/lib/db/people";

export default async function Goals({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [d, info] = await Promise.all([goalsVM(ctx), pageInfo(ctx, "goals", {})]);
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={ctx.me.name} help={info.page?.help} helpLabel={t("app.help")} />
      <GoalsView mine={d.mine} team={d.team} krOptions={d.krOptions} people={d.people} me={ctx.me.id} />
    </>
  );
}
