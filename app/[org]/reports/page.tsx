import { ListPage, OverviewPage, ContentBox, AnswerTile, WeekBars, HealthDonut, HeatMap, ReportTable, ExportButton, KrDrawer, CompareDates, PeriodPicker } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { compare } from "@/lib/db/history";
import { reportOverview, reportTeams, reportCycles } from "@/lib/db/reports";
import { fill } from "@/lib/domain/format";

type SP = { tab?: string; from?: string; to?: string; period?: string };

/** Reports (F11, F14): Overview, Teams (with the check-in heat map), Cycles, and Compare two dates. */
export default async function Reports({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<SP> }) {
  const { org } = await params;
  const sp = await searchParams;
  const tab = ["teams", "cycles", "compare"].includes(sp.tab ?? "") ? sp.tab! : "overview";
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const info = await pageInfo(ctx, "reports", { tab });
  const tabs = (info.page?.children ?? []).filter((c) => c.kind === "tab").map((c) => ({ id: c.id, label: c.label, route: c.route }));
  const head = { title: info.item?.label ?? info.page?.label ?? "", help: info.page?.help, helpLabel: t("app.help"), tabs, activeTab: info.item?.id ?? null };
  const picker = (p: { id: string; label: string; open: boolean; options: { value: string; label: string }[] } | null) => (p ? <PeriodPicker period={{ value: p.id, options: p.options, open: p.open, label: p.label }} /> : undefined);

  if (tab === "overview") {
    const d = await reportOverview(ctx, sp.period);
    const slice = (key: string, value: number, tone: "on" | "risk" | "off" | "ns") => ({ key, value, tone, label: t(`okr.status.${key}`) });
    return (
      <OverviewPage kicker={d.period?.label ?? ""} {...head} actions={picker(d.period)}
        tiles={d.tiles.map((x) => <AnswerTile key={x.id} tile={x} />)}
        main={<>
          <ContentBox boxKey="reports.progress" title={t("reports.progressByWeek")} sub={t("reports.progressSub")}><WeekBars percent label={t("reports.progressByWeek")} points={d.progress} /></ContentBox>
          <ContentBox boxKey="reports.rates" title={t("reports.rateByWeek")} sub={t("reports.rateSub")}><WeekBars percent label={t("reports.rateByWeek")} points={d.rates} /></ContentBox>
          <ReportTable boxKey="reports.pillars" title={t("reports.byPillar")} sub={t("reports.byPillarSub")} first={t("reports.col.pillar")} rows={d.pillars} />
        </>}
        side={<>
          <ContentBox boxKey="reports.health" title={t("home.health")}>
            <HealthDonut label={t("home.health")} total={t("home.healthTotal")} slices={[slice("on_track", d.health.on, "on"), slice("at_risk", d.health.risk, "risk"), slice("off_track", d.health.off, "off"), slice("none", d.health.none, "ns")]} />
          </ContentBox>
          <ContentBox boxKey="reports.export" title={t("reports.export")} sub={t("reports.exportSub")}>
            <div className="flex flex-wrap gap-3 p-6"><ExportButton what="krs" period={d.period?.id} label={t("reports.exportKrs")} /><ExportButton what="teams" period={d.period?.id} label={t("reports.exportTeams")} /></div>
          </ContentBox>
        </>}>
        <KrDrawer krs={d.krs} />
      </OverviewPage>
    );
  }
  if (tab === "teams") {
    const d = await reportTeams(ctx, sp.period);
    return (
      <ListPage kicker={d.period?.label ?? ""} {...head} actions={picker(d.period)}>
        <ReportTable boxKey="reports.teams" title={t("reports.byTeam")} sub={t("reports.byTeamSub")} first={t("reports.col.team")} rows={d.rows} action={<ExportButton what="teams" period={d.period?.id} label={t("reports.exportCsv")} />} />
        <ContentBox boxKey="reports.heat" title={t("reports.discipline")} sub={t("reports.disciplineSub")}>
          <div className="overflow-x-auto p-6"><HeatMap label={t("reports.discipline")} cols={d.weeks} rows={d.heat} /></div>
        </ContentBox>
      </ListPage>
    );
  }
  if (tab === "cycles") {
    const rows = await reportCycles(ctx);
    return (
      <ListPage kicker={ctx.org.name} {...head}>
        <ReportTable boxKey="reports.cycles" title={t("reports.cycles")} sub={t("reports.cyclesSub")} first={t("reports.col.period")} rows={rows} score />
      </ListPage>
    );
  }
  const d = await compare(ctx, sp.from, sp.to);
  return (
    <ListPage kicker={d.period} {...head}>
      <CompareDates key={`${d.from}-${d.to}`} from={d.from} to={d.to} period={d.period} rows={d.rows} changes={d.changes} />
      <KrDrawer krs={d.krs} />
    </ListPage>
  );
}
