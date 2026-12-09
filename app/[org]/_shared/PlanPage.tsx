import { PageHeader, PlanView, ContextBar, PlanOverview } from "@/components/betelos";
import { unitScope, contextBar } from "@/lib/db/scope";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { planVM } from "@/lib/db/planView";
import { heatmapVM } from "@/lib/db/heatmap";
import { planOverviewVM } from "@/lib/db/planOverview";
import { canEditStrategy } from "@/lib/domain/permissions";
import { fill } from "@/lib/domain/format";
import { getCompanyFoundation, ambitionLine } from "@/lib/db/strategy";

/** Strategy › Plan, shared by the main app (strategy/plan) and the simple app (s/strategy/okrs, Company OKRs); `route` is where it lives. */
export async function PlanPage({ org, sp, route }: { org: string; sp: { unit?: string; view?: string }; route: string }) {
  const ctx = await getCtx(org);
  const scope = await unitScope(ctx, sp.unit);
  const bar = await contextBar(ctx, org, scope, route);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [plan, info, heat, ov] = await Promise.all([planVM(ctx, scope.isCompany ? null : scope.dept?.id ?? null), pageInfo(ctx, route, {}), sp.view === "heatmap" ? heatmapVM(ctx, sp.unit) : undefined, planOverviewVM(ctx)]);
  // Ambition row on top of the outline (prototype vPlanner): the foundation's ambition, owned by the top unit's lead.
  const f = scope.isCompany ? await getCompanyFoundation(ctx) : null;
  const ambition = f ? await ambitionLine(ctx, f) : null;
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={scope.isCompany ? t("plan.title", { org: ctx.org.name, period: ctx.org.settings.period ?? "" }) : t("plan.unitTitle", { unit: scope.unit.name, period: ctx.org.settings.period ?? "" })}
        help={info.page?.help} helpLabel={t("app.help")}
        overview={{ boxKey: "plov", label: t("ov.label"), summary: t("ov.summary", { n: ov.summary.progress, w: ov.summary.week }), double: true, children: <PlanOverview vm={ov} /> }} />
      {bar && <ContextBar {...bar} />}
      <PlanView plan={plan} canEdit={canEditStrategy(ctx.actor) || ctx.actor.leadOf.length > 0} canPublish={canEditStrategy(ctx.actor)} heat={heat} ambition={ambition} />
    </>
  );
}
