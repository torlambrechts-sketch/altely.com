"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { CardGrid, CardKicker, CardTitle, CardText, CardFooter } from "../CardGrid";
import { useT } from "../Strings";
import { BuilderView } from "../map/BuilderView";
import { kids, type D } from "./kit";
import { OutlinerView, ColumnsView } from "./OutlineViews";
import { StoryMapView, MindMapView, TimelineView } from "./MapViews";
import { SheetView, CascadeView } from "./SheetViews";
import { CanvasView, XMatrixView, BoardView, GuidedView } from "./BoardViews";

export const BUILDER_VIEWS = ["outliner", "columns", "storymap", "mindmap", "timeline", "sheet", "canvas", "xmatrix", "board", "guided", "cascade"] as const;
type V = (typeof BUILDER_VIEWS)[number];

/** Keep only the objectives (and their pillars' other content) that match the search and owner filter. */
function filterD(d: D, q: string, owner: string): D {
  if (!q && !owner) return d;
  const K = kids(d);
  const s = q.toLowerCase();
  const keep = d.objectives.filter((o) => {
    const krs = K.krs(o.id), inis = K.inis(o.id), ts = inis.flatMap((i) => K.tasks(i.id));
    const all = [o, ...krs, ...inis, ...ts];
    return (!s || all.some((x) => x.name.toLowerCase().includes(s))) && (!owner || all.some((x) => x.ownerId === owner));
  }).map((o) => o.id);
  return { ...d, objectives: d.objectives.filter((o) => keep.includes(o.id)) };
}

/**
 * Strategy › Builder (artifact "Strategy plan", SB01–SB11): eleven ways to write and edit the strategy directly, chosen from cards.
 * `?view=` opens one; the quality checks stay below the cards.
 */
export function BuilderViews({ d }: { d: D }) {
  const t = useT();
  const path = usePathname();
  const params = useSearchParams();
  const v = params.get("view") as V | null;
  const view = v && (BUILDER_VIEWS as readonly string[]).includes(v) ? v : null;
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({});
  if (!view) {
    return (
      <>
        <ContentBox boxKey="builder-views" title={t("sb.box")} sub={t("sb.boxSub", { n: BUILDER_VIEWS.length })}>
          <CardGrid label={t("sb.box")} cards={[...BUILDER_VIEWS]} cardKey={(c) => c} dataAttr={(c) => c} renderCard={(c) => (
            <>
              <CardKicker>{t("sb.kicker", { n: String(BUILDER_VIEWS.indexOf(c) + 1).padStart(2, "0") })}</CardKicker>
              <CardTitle>{t(`sb.view.${c}`)}</CardTitle>
              <CardText>{t(`sb.desc.${c}`)}</CardText>
              <span className="text-[12.5px] text-t2">{t("sb.from", { from: t(`sb.from.${c}`) })}</span>
              <CardFooter><Link href={`${path}?view=${c}`} aria-label={t("sb.openView", { name: t(`sb.view.${c}`) })} className="rounded-btn border border-navy px-3 py-1.5 text-[14px] font-semibold text-navy hover:bg-sel">{t("sb.openBtn")}</Link></CardFooter>
            </>
          )} />
        </ContentBox>
        <div className="mt-5"><BuilderView checks={d.checks} /></div>
      </>
    );
  }
  const fd = filterD(d, q, f.owner ?? "");
  const people = d.people.filter((p) => [...d.objectives, ...d.krs, ...d.initiatives].some((x) => x.ownerId === p.id));
  return (
    <ContentBox boxKey={`builder-${view}`} title={t(`sb.view.${view}`)} sub={t(`sb.desc.${view}`)}
      actions={<Link href={path} className="rounded-btn border border-navy px-3 py-1.5 text-[14px] font-semibold text-navy hover:bg-sel">{t("sb.allViews")}</Link>}
      bar={view === "guided" ? undefined : <FilterBar filterSetId={`builder-${view}`} placeholder={t("sb.search")} q={q} onQ={setQ} values={f} onValues={setF}
        inline={[{ key: "owner", label: t("sb.col.owner"), all: t("sb.everyone"), options: people.map((p) => ({ value: p.id, label: p.name })) }]}
        count={t("sb.objN", { n: fd.objectives.length })} />}>
      {view === "outliner" && <OutlinerView d={fd} />}
      {view === "columns" && <ColumnsView d={fd} />}
      {view === "storymap" && <StoryMapView d={fd} />}
      {view === "mindmap" && <MindMapView d={fd} />}
      {view === "timeline" && <TimelineView d={fd} />}
      {view === "sheet" && <SheetView d={fd} />}
      {view === "canvas" && <CanvasView d={fd} />}
      {view === "xmatrix" && <XMatrixView d={fd} />}
      {view === "board" && <BoardView d={fd} />}
      {view === "guided" && <GuidedView d={d} checks={<BuilderView checks={d.checks} />} />}
      {view === "cascade" && <CascadeView d={fd} />}
    </ContentBox>
  );
}
