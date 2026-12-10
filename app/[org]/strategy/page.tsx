import { OverviewPage, ListPage, ContentBox, EmptyState, StrategyStatement, PillarGrid, HowWeWork, StrategyPeriod, KrDrawer, ObjectiveDrawer, OutlineTree, NewObjectiveButton } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { foundation, companyOkrs } from "@/lib/db/strategy";
import { fill } from "@/lib/domain/format";

/**
 * Strategy › Foundation: purpose, ambition, pillars with their company objectives, how we work, the strategy period (read-only).
 * Strategy › Company OKRs: the top unit's objectives by pillar, with how many team objectives support each.
 */
export default async function Strategy({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { org } = await params;
  const sp = await searchParams;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const company = sp.tab === "company";
  const info = await pageInfo(ctx, "strategy", { tab: company ? "company" : "foundation" });
  const tabs = (info.page?.children ?? []).filter((c) => c.kind === "tab").map((c) => ({ id: c.id, label: c.label, route: c.route }));
  if (company) {
    const c = await companyOkrs(ctx);
    return (
      <ListPage kicker={c.kicker} title={info.item?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")} tabs={tabs} keepTabs activeTab={info.item?.id ?? null}
        actions={<NewObjectiveButton options={c.edit} />}>
        {c.objectives.length ? c.groups.map((g) => <OutlineTree key={g.id} boxKey={`strategy.company.${g.id}`} title={g.title} objectives={g.objectives} krs={c.krs} />)
          : <ContentBox boxKey="strategy.company" title={info.item?.label ?? ""}><EmptyState title={t("company.empty")} /></ContentBox>}
        <KrDrawer krs={c.krs} />
        <ObjectiveDrawer objectives={c.objectives} krs={c.krs} options={c.edit} />
      </ListPage>
    );
  }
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
