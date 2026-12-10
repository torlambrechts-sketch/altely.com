import { ListPage, OutlineTree, UnitPicker, KrDrawer, ContentBox, EmptyState, KrKanban, NewObjectiveButton, ObjectiveDrawer, PeriodPicker, ClosedNote, CloseList, PlanningBoard, RetroList, AccuracyBox, TrashList, OkrLibrary, PlanningSession, OkrHeatMap, CompanyMap, ShareLinkButton } from "@/components/betelos";
import { orgTemplatesFor } from "@/lib/db/queries";
import { sessionData } from "@/lib/db/session";
import { getPeriods } from "@/lib/db/periods";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { outline, pillarGroups, okrHeatMap, companyOkrs } from "@/lib/db/strategy";
import { trashList } from "@/lib/db/trash";
import { fill } from "@/lib/domain/format";

/** Execution › Outline and Kanban: objectives → key results for my teams, the whole organisation or one unit, in one period (?period=, default the current one). */
export default async function Execution({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ scope?: string; tab?: string; period?: string; team?: string }> }) {
  const { org } = await params;
  const sp = await searchParams;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const VIEWS = ["kanban", "strategy", "heatmap", "map", "close", "planning", "trash", "library", "session"];
  const view = VIEWS.includes(sp.tab ?? "") ? sp.tab! : "outline";
  const info = await pageInfo(ctx, "execution", { tab: view });
  const tabs = (info.page?.children ?? []).filter((c) => c.kind === "tab").map((c) => ({ id: c.id, label: c.label, route: c.route }));
  // Planning works on the next period (all units by default, so reviewers see every set).
  const next = view === "planning" ? (await getPeriods(ctx.org.id)).find((p) => p.state === "next") ?? null : null;
  const d = await outline(ctx, sp.scope ?? (view === "planning" ? "all" : "mine"), next?.id ?? sp.period, { retros: view === "close" });
  const s = view === "session" ? await sessionData(ctx, sp.team) : null;
  const groups = view === "strategy" ? await pillarGroups(ctx, d.objectives, d.period?.value) : null;
  const heat = view === "heatmap" ? await okrHeatMap(ctx, d.period?.value) : null;
  const map = view === "map" ? await companyOkrs(ctx, d.period?.value) : null;
  const okrView = ["outline", "strategy", "kanban", "heatmap", "map"].includes(view);
  return (
    <ListPage kicker={s?.next && s.unit ? t("session.kicker", { team: s.unit.name, period: s.next.label }) : d.kicker} title={info.item?.label ?? info.page?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")} tabs={tabs} keepTabs activeTab={info.item?.id ?? null}
      actions={s ? <UnitPicker label={t("session.team")} options={s.options} value={s.unit?.id ?? ""} param="team" />
        : <>{view !== "planning" && <PeriodPicker period={d.period} />}{view !== "heatmap" && view !== "map" && <UnitPicker label={t("outline.scope")} options={d.options} value={d.scope} param="scope" />}{okrView && <ShareLinkButton label={t("share.view")} />}<NewObjectiveButton options={d.edit} /></>}>
      <ClosedNote period={d.period} />
      {s ? (s.next && s.unit ? <PlanningSession data={s} /> : <ContentBox boxKey="execution.session" title={t("session.title")}><EmptyState title={t("approval.noNext")} /></ContentBox>)
        : view === "trash" ? <TrashList rows={await trashList(ctx)} />
        : view === "library" ? <OkrLibrary options={d.edit} ours={await orgTemplatesFor(ctx)} />
        : view === "planning" ? (next ? <PlanningBoard objectives={d.objectives} periodId={next.id} periodLabel={next.label} canPublish={ctx.actor.isAdmin} />
          : <ContentBox boxKey="execution.planning" title={t("approval.boardEmpty")}><EmptyState title={t("approval.noNext")} /></ContentBox>)
        : view === "close" ? <>
          <CloseList objectives={d.objectives} krs={d.krs} nextLabel={d.nextLabel} />
          {d.retros && d.period && <><RetroList rows={d.retros.rows} periodId={d.period.value} /><AccuracyBox points={d.retros.points} accuracy={d.retros.accuracy} /></>}
        </>
        : heat ? <OkrHeatMap cols={heat.cols} rows={heat.rows} />
        : map ? (map.objectives.length ? <CompanyMap map={map.map} objectives={map.objectives} krs={map.krs} /> : <ContentBox boxKey="execution.map" title={t("map.map")}><EmptyState title={t("company.empty")} /></ContentBox>)
        : groups && d.objectives.length ? <>{groups.map((g) => <OutlineTree key={g.id} boxKey={`execution.strategy.${g.id}`} title={g.title} objectives={g.objectives} krs={d.krs} />)}</>
        : d.objectives.length && view === "kanban" ? <KrKanban krs={d.krs} only={d.boardKrIds} />
        : d.objectives.length ? <OutlineTree objectives={d.objectives} krs={d.krs} linkable />
        : <ContentBox boxKey="execution.outline" title={t("outline.title")}><EmptyState title={t("outline.empty")} /></ContentBox>}
      <KrDrawer krs={map ? map.krs : d.krs} />
      <ObjectiveDrawer objectives={map ? map.objectives : d.objectives} krs={map ? map.krs : d.krs} options={d.edit} />
    </ListPage>
  );
}
