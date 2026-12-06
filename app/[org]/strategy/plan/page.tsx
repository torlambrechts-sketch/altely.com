import { PageHeader, ContentBox, PlanView, ProgressBar, ContextBar } from "@/components/betelos";
import { unitScope, contextBar } from "@/lib/db/scope";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { planVM } from "@/lib/db/planView";
import { heatmapVM } from "@/lib/db/heatmap";
import { canEditStrategy } from "@/lib/domain/permissions";
import { fill } from "@/lib/domain/format";

export default async function Plan({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ unit?: string; view?: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const sp = await searchParams;
  const scope = await unitScope(ctx, sp.unit);
  const bar = await contextBar(ctx, org, scope, "strategy/plan");
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [plan, info, heat] = await Promise.all([planVM(ctx, scope.isCompany ? null : scope.dept?.id ?? null), pageInfo(ctx, "strategy/plan", {}), sp.view === "heatmap" ? heatmapVM(ctx, sp.unit) : undefined]);
  const p = plan.progress;
  const krs = plan.keyResults;
  const tiles = [
    { label: t("plan.ov.delivered"), value: `${p.plan.progress} %` },
    { label: t("plan.ov.krsOnTrack"), value: `${krs.filter((k) => k.status === "on_track" || k.status === "completed").length} / ${krs.length}` },
    { label: t("plan.ov.attention"), value: krs.filter((k) => k.status === "off_track" || k.status === "at_risk").length },
    { label: t("plan.ov.initiatives"), value: plan.initiatives.length },
  ];
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={scope.isCompany ? t("plan.title", { org: ctx.org.name, period: ctx.org.settings.period ?? "" }) : t("plan.unitTitle", { unit: scope.unit.name, period: ctx.org.settings.period ?? "" })}
        help={info.page?.help} helpLabel={t("app.help")} />
      {bar && <ContextBar {...bar} />}
      <ContentBox navy boxKey="plan-overview" title={t("plan.ov.title")}>
        <div className="grid grid-cols-[1fr_1.1fr] gap-10">
          <div className="grid grid-cols-2 gap-x-6 gap-y-4">
            {tiles.map((x) => <div key={x.label}><div className="text-[28px] font-bold leading-tight">{x.value}</div><div className="text-[14px] text-on-navy-2">{x.label}</div></div>)}
          </div>
          <div>
            <div className="mb-2 text-[15px] font-bold">{t("plan.ov.byPillar")}</div>
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
              {plan.pillars.map((pl) => (
                <li key={pl.id} className="grid grid-cols-[1fr_auto_48px] items-center gap-3 text-[14px]">
                  <span className="truncate">{pl.name}</span>
                  <ProgressBar value={p.pillar[pl.id]!.progress} status={p.pillar[pl.id]!.status} width={120} onNavy />
                  <b className="text-right">{p.pillar[pl.id]!.progress} %</b>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </ContentBox>
      <PlanView plan={plan} canEdit={canEditStrategy(ctx.actor) || ctx.actor.leadOf.length > 0} canPublish={canEditStrategy(ctx.actor)} heat={heat} />
    </>
  );
}
