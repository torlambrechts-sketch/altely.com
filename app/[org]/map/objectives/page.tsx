import { PageHeader, MapObjectives } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { mapVM } from "@/lib/db/map";
import { fill } from "@/lib/domain/format";
import { defaultObjective } from "@/lib/domain/mapViews";

export default async function Page({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ obj?: string }> }) {
  const { org } = await params;
  const sp = await searchParams;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [d, info] = await Promise.all([mapVM(ctx), pageInfo(ctx, "map/objectives", {})]);
  // The objective in the middle: ?obj=, else the first off-track one (prototype vMDrill).
  const o = defaultObjective(d.plan.objectives, (id) => d.plan.progress.obj[id]?.status, sp.obj);
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${t("map.kicker.objectives")}`} title={o?.name ?? t("map.title.objectives")} help={info.page?.help} helpLabel={t("app.help")} />
      {o && <MapObjectives d={d} objectiveId={o.id} />}
    </>
  );
}
