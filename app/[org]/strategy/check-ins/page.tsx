import { PageHeader, OverviewBox, OverviewControls, StatTiles, CheckInsView, ContextBar } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { unitScope, contextBar } from "@/lib/db/scope";
import { executionVM } from "@/lib/db/execution";
import { canEditStrategy } from "@/lib/domain/permissions";
import { fill } from "@/lib/domain/format";

export default async function CheckIns({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ unit?: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const scope = await unitScope(ctx, (await searchParams).unit);
  const [d, info, bar] = await Promise.all([executionVM(ctx, scope.isCompany ? null : scope.dept?.id ?? null), pageInfo(ctx, "strategy/check-ins", {}), contextBar(ctx, org, scope, "strategy/check-ins")]);
  const title = scope.isCompany ? t("ck.title", { org: ctx.org.name }) : t("ck.unitTitle", { unit: scope.unit.name });
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={title} help={info.page?.help} helpLabel={t("app.help")} actions={<OverviewControls boxKey="ck-overview" summary="" more={false} />} />
      {bar && <ContextBar {...bar} />}
      <OverviewBox boxKey="ck-overview" label={t("ck.overview")}>
        <StatTiles items={[
          { label: t("ck.tile.due"), value: d.krs.filter((k) => k.due).length },
          { label: t("ck.tile.onTrack"), value: d.krs.filter((k) => k.status === "on_track" || k.status === "completed").length },
          { label: t("ck.tile.atRisk"), value: d.krs.filter((k) => k.status === "at_risk").length },
          { label: t("ck.tile.offTrack"), value: d.krs.filter((k) => k.status === "off_track").length },
        ]} />
      </OverviewBox>
      <CheckInsView rows={d.krs} people={d.plan.people} canEdit={canEditStrategy(ctx.actor) || ctx.actor.leadOf.length > 0} />
    </>
  );
}
