import { PageHeader, CheckInsView, CheckInsOverview, ContextBar } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { unitScope, contextBar } from "@/lib/db/scope";
import { checkInsVM } from "@/lib/db/checkinsView";
import { canEditStrategy } from "@/lib/domain/permissions";
import { fill } from "@/lib/domain/format";

export default async function CheckIns({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ unit?: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const scope = await unitScope(ctx, (await searchParams).unit);
  const [vm, info, bar] = await Promise.all([checkInsVM(ctx, scope.isCompany ? null : scope.dept?.id ?? null), pageInfo(ctx, "strategy/check-ins", {}), contextBar(ctx, org, scope, "strategy/check-ins")]);
  const title = scope.isCompany ? t("ck.title", { org: ctx.org.name }) : t("ck.unitTitle", { unit: scope.unit.name });
  const done = vm.rows.filter((r) => r.info.doneWk).length;
  const due = new Date(`${vm.due}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={title} help={info.page?.help} helpLabel={t("app.help")}
        overview={{ boxKey: "ck-overview", label: t("ck.overview"), summary: t("ck.summary", { p: Math.round((done / Math.max(1, vm.rows.length)) * 100), due }), double: true, children: <CheckInsOverview vm={vm} /> }} />
      {bar && <ContextBar {...bar} />}
      <CheckInsView vm={vm} me={ctx.me.id} canEdit={canEditStrategy(ctx.actor) || ctx.actor.leadOf.length > 0} />
    </>
  );
}
