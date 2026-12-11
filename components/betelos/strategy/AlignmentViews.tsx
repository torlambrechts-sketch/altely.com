"use client";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useApp, useT } from "../Strings";
import { ContentBox } from "../ContentBox";
import { ViewSwitch } from "../ViewSwitch";
import { MapCanvas, type MapNode } from "../MapCanvas";
import { href } from "../nav";
import { setPref } from "@/lib/db/actions";
import { treeLayout } from "@/lib/domain/map";
import { onTrackShare } from "@/lib/domain/heat";
import { CompanyMap, type CompanyMapData } from "./CompanyMap";
import { AlignmentMatrix, type AlignCol, type AlignRow } from "./Alignment";
import { FilterBar } from "../FilterBar";
import { ExportImageButton, STATUS_LEGEND } from "../ExportImage";
import { DataTable } from "../DataTable";
import type { KrRow, ObjectiveRow } from "../home/types";

export type ChartUnit = { id: string; name: string; parentId: string | null; type: string; objectives: number; krs: number; health: { on: number; risk: number; off: number; none: number; total: number } };
const toneOf = (h: ChartUnit["health"]) => (!h.total || h.none === h.total ? "ns" : h.off > 0 ? "off" : h.risk > 0 ? "risk" : "on");

/** Strategy › Alignment (P3): Matrix (teams × pillars), Tree (priorities → company objectives → teams, on the map) and Chart (the org chart with OKR counts and status). Kept per person and in the link (?view=). */
export function AlignmentViews({ matrix, map, objectives, krs, units }: { matrix: { cols: AlignCol[]; rows: AlignRow[] }; map: CompanyMapData; objectives: ObjectiveRow[]; krs: KrRow[]; units: ChartUnit[] }) {
  const t = useT();
  const { slug, prefs } = useApp();
  const sp = useSearchParams();
  const [view, setView] = useState(() => sp.get("view") ?? (prefs["view:strategy.alignment"] as string | undefined) ?? "matrix");
  const pick = (v: string) => {
    setView(v); void setPref(slug, "view:strategy.alignment", v);
    const u = new URL(window.location.href); if (v === "matrix") u.searchParams.delete("view"); else u.searchParams.set("view", v);
    window.history.replaceState(window.history.state, "", u.href);
  };
  const [q, setQ] = useState(sp.get("q") ?? "");
  useEffect(() => {
    const u = new URL(window.location.href); if (q) u.searchParams.set("q", q); else u.searchParams.delete("q");
    window.history.replaceState(window.history.state, "", u.href);
  }, [q]);
  const switcher = <ViewSwitch label={t("align.views")} value={view} onChange={pick} options={[{ value: "matrix", label: t("align.matrix") }, { value: "tree", label: t("align.tree") }, { value: "chart", label: t("align.chart") }, { value: "cascade", label: t("align.cascade") }]} />;
  // AC41: the toolbar (search and view switch) stays the same in every view; only the content changes.
  return <>
    {/* F5: Matrix, Chart and Cascade save as an image here; the Tree map has the button in its own tools. */}
    <div data-page-toolbar><FilterBar filterSetId="strategy.alignment" placeholder={t("align.search")} q={q} onQ={setQ} action={<>{view !== "tree" && <ExportImageButton target={() => document.querySelector<HTMLElement>("[data-align-view]")} legend={view === "chart" ? undefined : STATUS_LEGEND(t)} filename={t(`align.${view}`)} />}{switcher}</>} /></div>
    <div data-align-view>{view === "tree" ? <CompanyMap map={map} objectives={objectives} krs={krs} q={q} /> : view === "chart" ? <OrgChart units={units} q={q} /> : view === "cascade" ? <Cascade map={map} objectives={objectives} q={q} /> : <AlignmentMatrix cols={matrix.cols} rows={matrix.rows} q={q} />}</div>
  </>;
}

function OrgChart({ units, q = "" }: { units: ChartUnit[]; q?: string }) {
  const t = useT();
  const { slug } = useApp();
  const router = useRouter();
  const byId = new Map(units.map((u) => [u.id, u]));
  const counts = (u: ChartUnit) => [t(u.objectives === 1 ? "home.tree.obj1" : "home.tree.objN", { n: u.objectives }), t(u.krs === 1 ? "home.tree.kr1" : "home.tree.krN", { n: u.krs })].join(" · ");
  // AC41: the search keeps the matching units and the units above them.
  const s = q.trim().toLowerCase();
  const keep = new Set<string>();
  if (s) for (const u of units) if (u.name.toLowerCase().includes(s)) for (let x: ChartUnit | undefined = u; x && !keep.has(x.id); x = x.parentId ? byId.get(x.parentId) : undefined) keep.add(x.id);
  const shown = s ? units.filter((u) => keep.has(u.id)) : units;
  const nodes: MapNode[] = treeLayout(shown).map((n) => {
    const u = byId.get(n.id)!; const tone = toneOf(u.health); const share = onTrackShare(u.health);
    return { ...n, label: `${u.name}: ${counts(u)}`, render: <>
      <span className="text-xs font-semibold text-fg-muted">{t(`unitType.${u.type}`)}</span>
      <b className="truncate text-sm text-fg">{u.name}</b>
      <span className="mt-auto flex items-center justify-between gap-2 text-xs text-fg-2" data-org-unit={u.name}>
        <span>{counts(u)}</span>
        <span className="rounded-full px-2 py-1 font-bold" style={{ background: `var(--st-${tone}-bg)`, color: `var(--st-${tone}-tx)` }}>{share === null ? "—" : `${share}%`}</span>
      </span></> };
  });
  return (
    <ContentBox boxKey="strategy.chart" title={t("align.chartTitle")} sub={t("align.chartSub")}>
      <div className="flex flex-col gap-3 p-4">
        <MapCanvas label={t("align.chartTitle")} nodes={nodes} canDrag={() => false} canDrop={() => false} onDrop={() => {}}
          onOpen={(id) => router.push(href(slug, `home?tab=team&team=${id}`, null))} />
      </div>
    </ContentBox>
  );
}

type CascadeRow = { key: string; parent: string | null; title: string; level: "pillar" | "company" | "team"; unit: string; progress: number | null; open: string | null };

/** Alignment › Cascade (F5): the top-down list, priorities → company objectives → the team objectives that support them. Search keeps a match's parents. */
function Cascade({ map, objectives, q }: { map: CompanyMapData; objectives: ObjectiveRow[]; q: string }) {
  const t = useT();
  const all: CascadeRow[] = [];
  const groups = [...map.pillars.map((p) => ({ id: p.id, title: p.title })), { id: "none", title: t("company.noPillar") }];
  for (const g of groups) {
    const objs = objectives.filter((o) => (o.pillarId ?? "none") === g.id);
    if (!objs.length) continue;
    all.push({ key: `p:${g.id}`, parent: null, title: g.title, level: "pillar", unit: "", progress: null, open: null });
    for (const o of objs) {
      all.push({ key: `o:${o.id}`, parent: `p:${g.id}`, title: o.title, level: "company", unit: o.unitName ?? "", progress: o.progress ?? null, open: `obj:${o.id}` });
      for (const x of map.teams.filter((x) => x.supportsKrId && o.krIds.includes(x.supportsKrId)))
        all.push({ key: `t:${o.id}:${x.id}`, parent: `o:${o.id}`, title: x.title, level: "team", unit: x.unitName, progress: x.progress, open: `obj:${x.id}` });
    }
  }
  const s = q.trim().toLowerCase();
  const keep = new Set<string>();
  if (s) for (const r of all) if (`${r.title} ${r.unit}`.toLowerCase().includes(s)) for (let x: CascadeRow | undefined = r; x && !keep.has(x.key); x = all.find((y) => y.key === x!.parent)) keep.add(x.key);
  const rows = s ? all.filter((r) => keep.has(r.key)) : all;
  return (
    <ContentBox boxKey="strategy.cascade" title={t("align.cascadeTitle")} sub={t("align.cascadeSub")}>
      <div data-cascade>
        <DataTable<CascadeRow> label={t("align.cascadeTitle")} rows={rows} rowKey={(r) => r.key} itemKey={(r) => r.open}
          tree={{ parent: (r) => r.parent, collapseLabel: t("common.collapse"), expandLabel: t("common.expand") }}
          columns={[
            { key: "title", header: t("align.col.okr"), cell: (r) => <span className={r.level === "pillar" ? "text-sm font-bold text-fg" : "text-sm text-fg"} data-cascade-level={r.level}>{r.title}</span> },
            { key: "unit", header: t("align.col.team"), cell: (r) => <span className="text-sm text-fg-2">{r.unit}</span> },
            { key: "progress", header: t("align.col.progress"), align: "right", cell: (r) => <span className="text-sm text-fg-2">{r.progress === null ? "" : `${r.progress}%`}</span> },
          ]} />
      </div>
    </ContentBox>
  );
}
