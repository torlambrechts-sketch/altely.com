import { ListPage, OutlineTree, UnitPicker, KrDrawer, ContentBox, EmptyState, KrKanban, NewObjectiveButton, ObjectiveDrawer, PeriodPicker, ClosedNote, CloseList } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { outline } from "@/lib/db/strategy";
import { fill } from "@/lib/domain/format";

/** Execution › Outline and Kanban: objectives → key results for my teams, the whole organisation or one unit, in one period (?period=, default the current one). */
export default async function Execution({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ scope?: string; tab?: string; period?: string }> }) {
  const { org } = await params;
  const sp = await searchParams;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const view = sp.tab === "kanban" || sp.tab === "close" ? sp.tab : "outline";
  const info = await pageInfo(ctx, "execution", { tab: view });
  const tabs = (info.page?.children ?? []).filter((c) => c.kind === "tab").map((c) => ({ id: c.id, label: c.label, route: c.route }));
  const d = await outline(ctx, sp.scope ?? "mine", sp.period);
  return (
    <ListPage kicker={d.kicker} title={info.item?.label ?? info.page?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")} tabs={tabs} keepTabs activeTab={info.item?.id ?? null}
      actions={<><PeriodPicker period={d.period} /><UnitPicker label={t("outline.scope")} options={d.options} value={d.scope} param="scope" /><NewObjectiveButton options={d.edit} /></>}>
      <ClosedNote period={d.period} />
      {view === "close" ? <CloseList objectives={d.objectives} krs={d.krs} nextLabel={d.nextLabel} />
        : d.objectives.length && view === "kanban" ? <KrKanban krs={d.krs} only={d.boardKrIds} />
        : d.objectives.length ? <OutlineTree objectives={d.objectives} krs={d.krs} />
        : <ContentBox boxKey="execution.outline" title={t("outline.title")}><EmptyState title={t("outline.empty")} /></ContentBox>}
      <KrDrawer krs={d.krs} />
      <ObjectiveDrawer objectives={d.objectives} krs={d.krs} options={d.edit} />
    </ListPage>
  );
}
