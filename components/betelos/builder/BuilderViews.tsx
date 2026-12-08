"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { CardGrid, CardKicker, CardTitle, CardText, CardFooter } from "../CardGrid";
import { useT } from "../Strings";
import { Button } from "../Button";
import { STATUSES } from "@/lib/domain/enums";
import { BuilderView } from "../map/BuilderView";
import { kids, useOps, useNewName, type D } from "./kit";
import { OutlinerView, ColumnsView } from "./OutlineViews";
import { StoryMapView, MindMapView, TimelineView } from "./MapViews";
import { SheetView, CascadeView } from "./SheetViews";
import { CanvasView, XMatrixView, BoardView, GuidedView } from "./BoardViews";

export const BUILDER_VIEWS = ["outliner", "columns", "storymap", "mindmap", "timeline", "sheet", "canvas", "xmatrix", "board", "guided", "cascade"] as const;
type V = (typeof BUILDER_VIEWS)[number];

/** The Plan filter bar's values applied to the builder data: search, owner, pillar, status, and the KR / Task switches. */
function filterD(d: D, q: string, f: FilterValues, keepAll = false): D {
  const K = kids(d);
  const s = q.toLowerCase();
  const keep = d.objectives.filter((o) => {
    const krs = K.krs(o.id), inis = K.inis(o.id), ts = inis.flatMap((i) => K.tasks(i.id));
    const all = [o, ...krs, ...inis, ...ts];
    return (!s || all.some((x) => x.name.toLowerCase().includes(s))) && (!f.owner || all.some((x) => x.ownerId === f.owner))
      && (!f.pillar || o.pillarId === f.pillar) && (!f.status || o.status === f.status);
  }).map((o) => o.id);
  return {
    ...d,
    pillars: f.pillar ? d.pillars.filter((p) => p.id === f.pillar) : d.pillars,
    objectives: d.objectives.filter((o) => keep.includes(o.id)),
    krs: keepAll || f.krs === "1" ? d.krs : [],
    tasks: keepAll || f.tasks === "1" ? d.tasks : [],
  };
}

/**
 * Strategy › Builder (artifact "Strategy plan", SB01–SB11): eleven ways to write and edit the strategy directly, chosen from cards.
 * `?view=` opens one; the quality checks stay below the cards.
 */
export function BuilderViews({ d }: { d: D }) {
  const t = useT();
  const path = usePathname();
  const params = useSearchParams();
  const ops = useOps();
  const nn = useNewName();
  const v = params.get("view");
  // The cascading sheet is the default builder view; ?view=all shows the cards.
  const view: V | "all" = v === "all" ? "all" : v && (BUILDER_VIEWS as readonly string[]).includes(v) ? (v as V) : "cascade";
  // The search belongs to the view it was typed in; filters carry over between views.
  const [qs, setQs] = useState({ view: "", q: "" });
  const q = qs.view === view ? qs.q : "";
  const setQ = (x: string) => setQs({ view, q: x });
  const [f, setF] = useState<FilterValues>({ krs: "1", tasks: "1" });
  const fd = filterD(d, q, f, view === "guided");
  const people = d.people.filter((p) => [...d.objectives, ...d.krs, ...d.initiatives].some((x) => x.ownerId === p.id));
  const cards = BUILDER_VIEWS.filter((c) => !q || `${t(`sb.view.${c}`)} ${t(`sb.desc.${c}`)} ${t(`sb.from.${c}`)}`.toLowerCase().includes(q.toLowerCase()));
  const count = view === "all" ? t("sb.viewsN", { n: cards.length }) : t("plan.items", { n: fd.objectives.length + fd.krs.filter((k) => fd.objectives.some((o) => o.id === k.objectiveId)).length + fd.initiatives.filter((i) => fd.objectives.some((o) => o.id === i.objectiveId)).length });
  // The Plan page's filter bar, on the cards and on every builder view.
  const bar = <FilterBar filterSetId={`builder-${view}`} placeholder={t(view === "all" ? "sb.searchViews" : "plan.search")} q={q} onQ={setQ}
    inline={[{ key: "owner", label: t("plan.f.owner"), all: t("ck.everyone"), options: people.map((p) => ({ value: p.id, label: p.name })) }]}
    filters={[
      { key: "pillar", label: t("plan.f.pillar"), options: d.pillars.map((p) => ({ value: p.id, label: p.name })) },
      { key: "status", label: t("plan.f.status"), options: STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) })) },
    ]}
    toggles={[{ key: "krs", label: t("plan.krsSwitch") }, { key: "tasks", label: t("plan.tasksSwitch") }]}
    values={f} onValues={setF} count={count}
    action={d.canEdit && view !== "all" ? <Button variant="primary" onClick={() => ops.add("objective", { name: nn("objective"), pillarId: f.pillar || d.pillars[0]?.id || null })}>{t("plan.newObjective")}</Button> : undefined} />;
  const switchLink = view === "all"
    ? <Link href={path} className="rounded-btn border border-navy px-3 py-1.5 text-[14px] font-semibold text-navy hover:bg-sel">{t("sb.backDefault")}</Link>
    : <Link href={`${path}?view=all`} className="rounded-btn border border-navy px-3 py-1.5 text-[14px] font-semibold text-navy hover:bg-sel">{t("sb.allViews")}</Link>;
  if (view === "all") {
    return (
      <>
        <ContentBox boxKey="builder-views" title={t("sb.box")} sub={t("sb.boxSub", { n: BUILDER_VIEWS.length })} actions={switchLink} bar={bar}>
          <CardGrid label={t("sb.box")} cards={cards} cardKey={(c) => c} dataAttr={(c) => c} renderCard={(c) => (
            <>
              <CardKicker>{t("sb.kicker", { n: String(BUILDER_VIEWS.indexOf(c) + 1).padStart(2, "0") })}</CardKicker>
              <CardTitle>{t(`sb.view.${c}`)}</CardTitle>
              <CardText>{t(`sb.desc.${c}`)}</CardText>
              <span className="text-[12.5px] text-t2">{t("sb.from", { from: t(`sb.from.${c}`) })}</span>
              <CardFooter><Link href={`${path}?view=${c}`} aria-label={t("sb.openView", { name: t(`sb.view.${c}`) })} className="rounded-btn border border-navy px-3 py-1.5 text-[14px] font-semibold text-navy hover:bg-sel">{t("sb.openBtn")}</Link></CardFooter>
            </>
          )} />
        </ContentBox>
        <BuilderView checks={d.checks} />
      </>
    );
  }
  return (
    <ContentBox boxKey={`builder-${view}`} title={t(`sb.view.${view}`)} sub={t(`sb.desc.${view}`)} actions={switchLink} bar={bar}>
      <div className="min-w-0 overflow-x-auto">
        {view === "outliner" && <OutlinerView d={fd} />}
        {view === "columns" && <ColumnsView d={fd} />}
        {view === "storymap" && <StoryMapView d={fd} />}
        {view === "mindmap" && <MindMapView d={fd} />}
        {view === "timeline" && <TimelineView d={fd} />}
        {view === "sheet" && <SheetView d={fd} />}
        {view === "canvas" && <CanvasView d={fd} />}
        {view === "xmatrix" && <XMatrixView d={fd} />}
        {view === "board" && <BoardView d={fd} />}
        {view === "guided" && <GuidedView d={fd} checks={<BuilderView checks={d.checks} />} />}
        {view === "cascade" && <CascadeView d={{ ...fd, krs: d.krs, tasks: d.tasks }} krs={f.krs === "1"} tasks={f.tasks === "1"} />}
      </div>
    </ContentBox>
  );
}
