import { ListPage, OverviewPage, ContentBox, AnswerTile, WeekBars, HealthDonut, HeatMap, ReportTable, ExportButton, KrDrawer, CompareDates, PeriodPicker, ReviewObjectives, ReviewDraftBox, PublishedReviews, AttentionList, EmptyState, PrintButton, UnitPicker, SaveReportButton, SavedReports, PendingChanges } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { compare } from "@/lib/db/history";
import { reportOverview, reportTeams, reportCycles, reportReview, savedReportsOf } from "@/lib/db/reports";
import { fill } from "@/lib/domain/format";
import { publishedReviewsOf } from "@/lib/db/reviews";
import { canPublishReview, canSeeLiveReview } from "@/lib/domain/reviews";

type SP = { tab?: string; from?: string; to?: string; period?: string; unit?: string };

/** Reports (F11, F14): Overview, Teams (with the check-in heat map), Cycles, and Compare two dates. */
export default async function Reports({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<SP> }) {
  const { org } = await params;
  const sp = await searchParams;
  const tab = ["teams", "cycles", "compare", "review", "board", "saved"].includes(sp.tab ?? "") ? sp.tab! : "overview";
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const info = await pageInfo(ctx, "reports", { tab });
  const tabs = (info.page?.children ?? []).filter((c) => c.kind === "tab").map((c) => ({ id: c.id, label: c.label, route: c.route }));
  const head = { title: info.item?.label ?? info.page?.label ?? "", help: info.page?.help, helpLabel: t("app.help"), tabs, activeTab: info.item?.id ?? null };
  const picker = (p: { id: string; label: string; open: boolean; options: { value: string; label: string }[] } | null) => (p ? <PeriodPicker period={{ value: p.id, options: p.options, open: p.open, label: p.label }} /> : undefined);

  const unitPick = (u: { value: string; options: { value: string; label: string }[] }) => <UnitPicker label={t("reports.unit")} options={u.options} value={u.value} />;
  const save = <SaveReportButton />;
  if (tab === "saved") return <ListPage kicker={ctx.org.name} {...head}><SavedReports rows={await savedReportsOf(ctx)} /></ListPage>;
  if (tab === "overview") {
    const d = await reportOverview(ctx, sp.period, sp.unit);
    const slice = (key: string, value: number, tone: "on" | "risk" | "off" | "ns") => ({ key, value, tone, label: t(`okr.status.${key}`) });
    return (
      <OverviewPage kicker={d.period?.label ?? ""} {...head} actions={<>{unitPick(d.unit)}{picker(d.period)}{save}</>}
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
    const d = await reportTeams(ctx, sp.period, sp.unit);
    return (
      <ListPage kicker={d.period?.label ?? ""} {...head} actions={<>{unitPick(d.unit)}{picker(d.period)}{save}</>}>
        <ReportTable pageBar boxKey="reports.teams" title={t("reports.byTeam")} sub={t("reports.byTeamSub")} first={t("reports.col.team")} rows={d.rows} action={<ExportButton what="teams" period={d.period?.id} label={t("reports.exportCsv")} />} />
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
        <ReportTable pageBar boxKey="reports.cycles" title={t("reports.cycles")} sub={t("reports.cyclesSub")} first={t("reports.col.period")} rows={rows} score />
      </ListPage>
    );
  }
  if (tab === "review" || tab === "board") {
    // AC24: board viewers see company OKRs and published reviews only, never the live mid-cycle review.
    const board = tab === "board" || !canSeeLiveReview(ctx.actor);
    const d = await reportReview(ctx, sp.period, { company: board });
    const published = <PublishedReviews rows={await publishedReviewsOf(ctx, d.period?.id)} />;
    const behind = d.objectives.filter((o) => o.gap < 0).length;
    const lastConf = d.confidence[d.confidence.length - 1]?.value ?? null;
    return (
      <OverviewPage kicker={board ? t("board.kicker", { org: ctx.org.name, period: d.period?.label ?? "", date: new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) }) : d.period?.label ?? ""} {...head}
        actions={board ? <>{picker(d.period)}<PrintButton label={t("board.print")} />{save}</> : <>{picker(d.period)}{save}</>}
        tiles={d.weeks ? [
          <AnswerTile key="week" tile={{ id: "week", question: t("review.q.where"), answer: t("review.week", { week: d.week, weeks: d.weeks }), tone: "ns", detail: t("review.a.left", { n: d.weeks - d.week }) }} />,
          <AnswerTile key="expected" tile={{ id: "expected", question: t("review.expected"), answer: `${d.expected}%`, tone: "ns", detail: t("review.expectedHelp") }} />,
          <AnswerTile key="behind" tile={{ id: "behind", question: t("review.q.onPace"), answer: t("review.a.onOf", { on: d.objectives.length - behind, all: d.objectives.length }), tone: behind ? "risk" : "on", detail: t("review.a.onPace") }} />,
          <AnswerTile key="attention" tile={{ id: "attention", question: t("review.attention"), answer: String(d.attention.length), tone: d.attention.length ? "risk" : "on", detail: d.attention.slice(0, 3).map((a) => a.title).join(", ") || t("review.attentionEmpty") }} />,
        ] : []}
        main={d.weeks ? <>
          <ContentBox boxKey="reports.review.confidence" title={t("review.confidence")} sub={lastConf === null ? undefined : `${t("home.confidence")}: ${lastConf}`}><WeekBars label={t("review.confidence")} points={d.confidence} /></ContentBox>
          {!board && <ReviewDraftBox period={d.period?.id} canPublish={canPublishReview(ctx.actor)} />}
          {published}
          <ReviewObjectives rows={d.objectives} />
          {!canSeeLiveReview(ctx.actor) ? null : d.attention.length ? <AttentionList rows={d.attention} /> : <ContentBox boxKey="reports.review.attention" title={t("review.attention")}><EmptyState title={t("review.attentionEmpty")} /></ContentBox>}
          {!board && <PendingChanges krs={d.krs} />}
        </> : <EmptyState title={t("review.noPeriod")} />}>
        <KrDrawer krs={d.krs} />
      </OverviewPage>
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
