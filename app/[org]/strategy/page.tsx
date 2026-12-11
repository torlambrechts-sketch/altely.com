import { OverviewPage, ListPage, ContentBox, EmptyState, StrategyStatement, PillarGrid, HowWeWork, StrategyPeriod, FoundationDiscussion, FoundationEditButton, ShareLinkButton, KrDrawer, ObjectiveDrawer, OutlineTree, NewObjectiveButton, PeriodPicker, ClosedNote, PeriodHistory, AlignmentMatrix, Initiatives, CompanyMap, AlignmentViews, PageViewSwitch, OverviewStats, LinkButton } from "@/components/betelos";
import { getPrefs } from "@/lib/db/queries";
import { initiativesPage } from "@/lib/db/initiatives";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { foundation, companyOkrs, history, alignmentMatrix, orgChart } from "@/lib/db/strategy";
import { fill } from "@/lib/domain/format";

/**
 * Strategy › Foundation: purpose, ambition, pillars with their company objectives, how we work, the strategy period (read-only).
 * Strategy › Company OKRs: the top unit's objectives by pillar, with how many team objectives support each (?period=).
 * Strategy › History: how each closed period ended.
 */
export default async function Strategy({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ tab?: string; period?: string; view?: string }> }) {
  const { org } = await params;
  const sp = await searchParams;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const company = sp.tab === "company";
  const info = await pageInfo(ctx, "strategy", { tab: company ? "company" : sp.tab === "history" || sp.tab === "alignment" || sp.tab === "initiatives" ? sp.tab : "foundation" });
  const tabs = (info.page?.children ?? []).filter((c) => c.kind === "tab").map((c) => ({ id: c.id, label: c.label, route: c.route }));
  if (sp.tab === "history") {
    const h = await history(ctx);
    const objectives = h.flatMap((p) => p.company);
    const krs = h.flatMap((p) => p.krs);
    return (
      <ListPage kicker={ctx.org.name} title={info.item?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")} tabs={tabs} keepTabs activeTab={info.item?.id ?? null}>
        <PeriodHistory periods={h} />
        <KrDrawer krs={krs} />
        <ObjectiveDrawer objectives={objectives} krs={krs} options={{ units: [], krs: [], pillars: [], rootUnitId: null }} />
      </ListPage>
    );
  }
  if (sp.tab === "initiatives") {
    const w = await initiativesPage(ctx);
    return (
      <ListPage kicker={ctx.org.name} title={info.item?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")} tabs={tabs} keepTabs activeTab={info.item?.id ?? null}>
        <Initiatives rows={w.rows} work={w.work} threads={w.threads} units={w.units} capacity={w.capacity} />
      </ListPage>
    );
  }
  if (sp.tab === "alignment") {
    const [a, c, units] = await Promise.all([alignmentMatrix(ctx, sp.period), companyOkrs(ctx, sp.period), orgChart(ctx, sp.period)]);
    return (
      <ListPage kicker={ctx.org.name} title={info.item?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")} tabs={tabs} keepTabs activeTab={info.item?.id ?? null}
        actions={<PeriodPicker period={a.period} />}>
        <AlignmentViews matrix={<AlignmentMatrix cols={a.cols} rows={a.rows} />} map={c.map} objectives={c.objectives} krs={c.krs} units={units} />
        <KrDrawer krs={a.krs} />
        <ObjectiveDrawer objectives={a.objectives} krs={a.krs} options={a.edit} />
      </ListPage>
    );
  }
  if (company) {
    const c = await companyOkrs(ctx, sp.period);
    const pref = (await getPrefs(ctx))["view:strategy.company"];
    const view = sp.view === "map" || sp.view === "rows" ? sp.view : pref === "map" ? "map" : "rows";
    const o = c.overview;
    const switcher = <PageViewSwitch value={view} fallback="rows" prefKey="view:strategy.company" options={[{ value: "rows", label: t("map.rows") }, { value: "map", label: t("map.map") }]} />;
    return (
      <ListPage kicker={c.kicker} title={info.item?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")} tabs={tabs} keepTabs activeTab={info.item?.id ?? null}
        actions={<><PeriodPicker period={c.period} /><LinkButton href={`/${org}/reports?tab=review`}>{t("overview.startReview")}</LinkButton><NewObjectiveButton options={c.edit} /></>}
        overview={c.objectives.length && view !== "map" ? { boxKey: "strategy.company.overview", label: t("overview.company"), summary: t("overview.summary", { p: o.progress, e: o.expected ?? "—" }), children: (
          <OverviewStats items={[
            { value: `${o.progress}%`, label: t("overview.progress"), sub: o.expected != null ? t("overview.expected", { n: o.expected }) : undefined, tone: o.expected == null ? undefined : o.progress >= o.expected ? "ok" : o.progress >= o.expected - 15 ? "risk" : "off" },
            { value: `${o.health.on} · ${o.health.risk} · ${o.health.off}`, label: t("overview.split"), sub: t("overview.splitSub", { n: o.health.none }) },
            { value: o.confidence ?? "—", label: t("overview.confidence"), sub: o.confidenceChange != null ? t("overview.change", { n: `${o.confidenceChange > 0 ? "+" : ""}${o.confidenceChange}` }) : undefined, tone: o.confidenceChange != null && o.confidenceChange < 0 ? "risk" : undefined },
            { value: o.checkInRate != null ? `${o.checkInRate}%` : "—", label: t("overview.rate") },
          ]} />) } : undefined}>
        <ClosedNote period={c.period} />
        {c.objectives.length ? (view === "map"
          ? <CompanyMap map={c.map} objectives={c.objectives} krs={c.krs} switcher={switcher} />
          : <OutlineTree boxKey="strategy.company" title={info.item?.label ?? ""} objectives={c.objectives} krs={c.krs} switcher={switcher} linkable group="pillar" groups={["pillar"]}
              pillars={Object.fromEntries(c.groups.flatMap((g, i) => g.objectives.map((o) => [o.id, { key: g.id, label: g.title, order: i }])))} />)
          : <ContentBox boxKey="strategy.company" title={info.item?.label ?? ""}><EmptyState title={t("company.empty")} /></ContentBox>}
        <KrDrawer krs={c.krs} />
        <ObjectiveDrawer objectives={c.objectives} krs={c.krs} options={c.edit} />
      </ListPage>
    );
  }
  const d = await foundation(ctx);
  const shell = { kicker: [ctx.org.name, d?.horizon].filter(Boolean).join(" · "), title: info.item?.label ?? info.page?.label ?? "", help: info.page?.help, helpLabel: t("app.help"), tabs, activeTab: info.item?.id ?? null, actions: <><ShareLinkButton />{d?.canEdit && <FoundationEditButton value={d.edit} />}</> };
  if (!d) return <OverviewPage {...shell} main={<ContentBox boxKey="strategy.empty" title={t("strategy.pillars")}><EmptyState title={t("strategy.empty")} sub={t("strategy.emptySub")} /></ContentBox>} />;
  return (
    <OverviewPage {...shell}
      header={<><StrategyStatement purpose={d.purpose} ambition={d.ambition} horizon={d.horizon} /><PillarGrid pillars={d.pillars} /></>}
      row={[<HowWeWork key="how" items={d.howWeWork} />, <StrategyPeriod key="period" period={d.period} />, <FoundationDiscussion key="talk" threads={d.discussion} />]}>
      <KrDrawer krs={d.krs} />
    </OverviewPage>
  );
}
