import { PageHeader, OverviewBox, OverviewControls, StatTiles, HealthView, ContextBar } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { unitScope, contextBar } from "@/lib/db/scope";
import { executionVM } from "@/lib/db/execution";
import { fill } from "@/lib/domain/format";
import { getPeople } from "@/lib/db/queries";
import { canEditStrategy } from "@/lib/domain/permissions";

export default async function Health({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ unit?: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const scope = await unitScope(ctx, (await searchParams).unit);
  const [d, info, bar] = await Promise.all([executionVM(ctx, scope.isCompany ? null : scope.dept?.id ?? null), pageInfo(ctx, "strategy/health", {}), contextBar(ctx, org, scope, "strategy/health")]);
  const P = d.plan.progress;
  const objName = (id: string) => d.plan.objectives.find((o) => o.id === id)?.name ?? "";
  const inis = d.plan.initiatives.map((i) => ({ id: i.id, name: i.name, status: i.status, tone: P.ini[i.id]!, progress: i.progress, objective: objName(i.objectiveId) }));
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={scope.isCompany ? t("health.title", { org: ctx.org.name }) : t("health.unitTitle", { unit: scope.unit.name })} help={info.page?.help} helpLabel={t("app.help")} actions={<OverviewControls boxKey="health-overview" summary="" more={false} />} />
      {bar && <ContextBar {...bar} />}
      <OverviewBox boxKey="health-overview" label={t("health.overview")}>
        <StatTiles items={[
          { label: t("plan.ov.delivered"), value: `${P.plan.progress} %` },
          { label: t("health.tile.objectives"), value: `${d.plan.objectives.filter((o) => P.obj[o.id]!.status === "on_track" || P.obj[o.id]!.status === "completed").length} / ${d.plan.objectives.length}` },
          { label: t("health.tile.initiatives"), value: inis.length },
          { label: t("health.tile.delayed"), value: inis.filter((i) => i.status === "delayed").length },
          { label: t("health.tile.kpis"), value: `${d.kpis.filter((k) => k.status === "on_track").length} / ${d.kpis.length}` },
        ]} />
      </OverviewBox>
      <HealthView d={{
        objectives: d.plan.objectives.map((o) => ({ id: o.id, name: o.name, unit: o.unitId ? d.plan.units[o.unitId] ?? "" : "", progress: P.obj[o.id]!.progress, status: P.obj[o.id]!.status })),
        kpis: d.kpis, initiatives: inis, focus: d.focus, checkIns: d.checkIns, quality: d.quality, decisions: d.decisions, canDecide: canEditStrategy(ctx.actor),
        people: Object.fromEntries((await getPeople(ctx.org.id)).map((p) => [p.id, { name: p.name, initials: p.initials, color: p.color }])),
        warnings: [
          ...d.krs.filter((k) => k.status === "off_track" || k.status === "at_risk").map((k) => ({ id: k.id, type: "key_result" as const, name: k.name, parent: k.objective, status: k.status, statusLabelKey: `status.${k.status}` })),
          ...inis.filter((i) => i.status === "delayed").map((i) => ({ id: i.id, type: "initiative" as const, name: i.name, parent: i.objective, status: i.tone, statusLabelKey: `iniStatus.${i.status}` })),
        ],
      }} />
    </>
  );
}
