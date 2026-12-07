import { PageHeader, PlanView, ContextBar, PlanOverview, OverviewControls } from "@/components/betelos";
import { unitScope, contextBar } from "@/lib/db/scope";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { planVM } from "@/lib/db/planView";
import { heatmapVM } from "@/lib/db/heatmap";
import { planOverviewVM } from "@/lib/db/planOverview";
import { canEditStrategy } from "@/lib/domain/permissions";
import { fill } from "@/lib/domain/format";

export default async function Plan({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ unit?: string; view?: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const sp = await searchParams;
  const scope = await unitScope(ctx, sp.unit);
  const bar = await contextBar(ctx, org, scope, "strategy/plan");
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [plan, info, heat, ov] = await Promise.all([planVM(ctx, scope.isCompany ? null : scope.dept?.id ?? null), pageInfo(ctx, "strategy/plan", {}), sp.view === "heatmap" ? heatmapVM(ctx, sp.unit) : undefined, planOverviewVM(ctx)]);
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={scope.isCompany ? t("plan.title", { org: ctx.org.name, period: ctx.org.settings.period ?? "" }) : t("plan.unitTitle", { unit: scope.unit.name, period: ctx.org.settings.period ?? "" })}
        help={info.page?.help} helpLabel={t("app.help")} actions={<OverviewControls boxKey="plov" summary={t("ov.summary", { n: ov.summary.progress, w: ov.summary.week })} />} />
      {bar && <ContextBar {...bar} />}
      <PlanOverview vm={ov} />
      <PlanView plan={plan} canEdit={canEditStrategy(ctx.actor) || ctx.actor.leadOf.length > 0} canPublish={canEditStrategy(ctx.actor)} heat={heat} />
    </>
  );
}
