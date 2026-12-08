import { PageHeader, MyStrategyView, MyStrategyHeader } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { fill } from "@/lib/domain/format";
import { orgStrategyVM } from "@/lib/db/orgStrategy";

/** Strategy › My strategy: one unit's strategy next to the company strategy, edited in place by its lead. `?unit=` picks the unit. */
export default async function Page({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ unit?: string }> }) {
  const [{ org }, sp] = await Promise.all([params, searchParams]);
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [vm, info] = await Promise.all([orgStrategyVM(ctx), pageInfo(ctx, "strategy/my-strategy", {})]);
  const unitId = vm.units.find((u) => u.id === sp.unit)?.id ?? vm.units.find((u) => vm.leadOf.includes(u.id))?.id ?? vm.units[0]?.id;
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={info.page?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")} />
      {unitId ? <><MyStrategyHeader vm={vm} unitId={unitId} /><MyStrategyView vm={vm} unitId={unitId} /></> : <p>{t("ostr.noUnit")}</p>}
    </>
  );
}
