import { PageHeader, HealthView, HealthOverview, ContextBar } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { unitScope, contextBar } from "@/lib/db/scope";
import { healthVM } from "@/lib/db/healthView";
import { canEditStrategy } from "@/lib/domain/permissions";
import { fill } from "@/lib/domain/format";

export default async function Health({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ unit?: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const scope = await unitScope(ctx, (await searchParams).unit);
  const [vm, info, bar] = await Promise.all([healthVM(ctx, scope.isCompany ? null : scope.dept?.id ?? null), pageInfo(ctx, "strategy/health", {}), contextBar(ctx, org, scope, "strategy/health")]);
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={scope.isCompany ? t("hl.title") : t("health.unitTitle", { unit: scope.unit.name })} help={info.page?.help} helpLabel={t("app.help")}
        overview={{ boxKey: "health-overview", label: t("health.overview"), summary: t("hl.summary", { name: vm.weakest ? t(`hl.score.${vm.weakest}`) : "—", n: vm.warnings.length }), double: true, children: <HealthOverview vm={vm} /> }} />
      {bar && <ContextBar {...bar} />}
      <HealthView vm={vm} canDecide={canEditStrategy(ctx.actor)} canEdit={canEditStrategy(ctx.actor) || ctx.actor.leadOf.length > 0} />
    </>
  );
}
