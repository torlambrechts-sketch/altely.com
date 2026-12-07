import { PageHeader, PlanView, ContextBar, PlanOverview } from "@/components/betelos";
import { unitScope, contextBar } from "@/lib/db/scope";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { planVM } from "@/lib/db/planView";
import { heatmapVM } from "@/lib/db/heatmap";
import { planOverviewVM } from "@/lib/db/planOverview";
import { canEditStrategy } from "@/lib/domain/permissions";
import { fill } from "@/lib/domain/format";
import { getCompanyFoundation, type ItemExtra } from "@/lib/db/strategy";
import { getUnits } from "@/lib/db/queries";
import { journey } from "@/lib/domain/foundation";

export default async function Plan({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ unit?: string; view?: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const sp = await searchParams;
  const scope = await unitScope(ctx, sp.unit);
  const bar = await contextBar(ctx, org, scope, "strategy/plan");
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [plan, info, heat, ov] = await Promise.all([planVM(ctx, scope.isCompany ? null : scope.dept?.id ?? null), pageInfo(ctx, "strategy/plan", {}), sp.view === "heatmap" ? heatmapVM(ctx, sp.unit) : undefined, planOverviewVM(ctx)]);
  // Ambition row on top of the outline (prototype vPlanner): the foundation's ambition, owned by the top unit's lead.
  const f = scope.isCompany ? await getCompanyFoundation(ctx) : null;
  const amb = (f?.items ?? []).filter((i) => i.section === "ambition").map((i) => ({ label: i.key, base: (i.extra as ItemExtra).base ?? 0, current: (i.extra as ItemExtra).current ?? 0, target: (i.extra as ItemExtra).target ?? 0, baseLabel: "", currentLabel: "", targetLabel: i.value }));
  const hz = (f?.items ?? []).filter((i) => i.section === "horizon").map((i) => ({ id: i.id, name: i.key, time: (i.extra as ItemExtra).time ?? "", budget: i.value, focus: i.text, now: !!(i.extra as ItemExtra).now }));
  const jy = journey(hz, amb);
  const root = (await getUnits(ctx.org.id)).find((u) => !u.parentId);
  const ambition = amb.length ? { text: `${jy.summitYear ?? ""}: ${amb.map((a) => `${a.targetLabel} ${a.label.toLowerCase()}`).join(" · ")}`, ownerId: root?.leadId ?? null, progress: jy.wayToAmbition } : null;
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
