import { OverviewPage, ContentBox, EmptyState, StrategyStatement, PillarGrid, HowWeWork, StrategyPeriod, KrDrawer } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { foundation } from "@/lib/db/strategy";
import { fill } from "@/lib/domain/format";

/** Strategy › Foundation: purpose, ambition, pillars with their company objectives, how we work, the strategy period (read-only). */
export default async function Strategy({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const info = await pageInfo(ctx, "strategy", { tab: "foundation" });
  const tabs = (info.page?.children ?? []).filter((c) => c.kind === "tab").map((c) => ({ id: c.id, label: c.label, route: c.route }));
  const d = await foundation(ctx);
  const shell = { kicker: [ctx.org.name, d?.horizon].filter(Boolean).join(" · "), title: info.item?.label ?? info.page?.label ?? "", help: info.page?.help, helpLabel: t("app.help"), tabs, activeTab: info.item?.id ?? null };
  if (!d) return <OverviewPage {...shell} main={<ContentBox boxKey="strategy.empty" title={t("strategy.pillars")}><EmptyState title={t("strategy.empty")} sub={t("strategy.emptySub")} /></ContentBox>} />;
  return (
    <OverviewPage {...shell}
      header={<><StrategyStatement purpose={d.purpose} ambition={d.ambition} horizon={d.horizon} /><PillarGrid pillars={d.pillars} /></>}
      main={<HowWeWork items={d.howWeWork} />}
      side={<StrategyPeriod period={d.period} />}>
      <KrDrawer krs={d.krs} />
    </OverviewPage>
  );
}
