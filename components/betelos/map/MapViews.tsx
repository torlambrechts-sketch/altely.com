"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { MapCanvas, MapNode, MapEdges, useMapPref, type MapEdge } from "./MapCanvas";
import { layoutTree } from "@/lib/domain/mapLayout";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { ViewSwitch } from "../ViewSwitch";
import { DataTable } from "../DataTable";
import { KanbanBoard } from "../KanbanBoard";
import { OutlineTree, type OutlineNode } from "../OutlineTree";
import { StatusPill } from "../StatusPill";
import { StrategyChip } from "../StrategyChip";
import { TypeChip } from "../TypeChip";
import { PersonAvatar } from "../PersonAvatar";
import { Modal } from "../Modal";
import { Select } from "../Field";
import { useApp, useT } from "../Strings";
import { useItem } from "../drawer/useItem";
import type { PlanVM } from "../plan/types";
import type { Status } from "@/lib/domain/enums";

type Item = { type: string; id: string; name: string; ownerId: string | null };
export type MapData = {
  plan: PlanVM;
  tasks: { id: string; name: string; ownerId: string | null; status: string; due: string | null; initiativeId: string | null }[];
  units: { id: string; name: string; type: string; parentId: string | null }[];
  deps: { id: string; from: Item | undefined; to: Item | undefined; kind: "blocks" | "depends_on"; status: "active" | "broken" | "resolved"; note: string }[];
  blocked: { objectiveId: string; name: string; blockers: { via: Item; blocker: Item; kind: string; status: string; note: string }[] }[];
  plans: { id: string; name: string; type: string; parentId: string | null; leadId: string | null; objectives: number; atRisk: number; aligned: number | null; score: number | null; tone: Status; people: string[] }[];
};
function useWho(plan: PlanVM) {
  return function who(id: string | null) {
    const p = id ? plan.people[id] : null;
    return p ? <span className="flex items-center gap-2"><PersonAvatar initials={p.initials} color={p.color} size={22} />{p.name}</span> : "—";
  };
}
const typeOf = (t: string) => (t === "task" ? "ambition" : t) as "ambition" | "pillar" | "objective" | "key_result" | "initiative";

/** Map › Plans (prototype vMPlans): unit plans as a tree of cards on the map canvas, with score, objectives, at risk and % aligned. */
export function MapPlans({ d }: { d: MapData }) {
  const t = useT();
  const [open, setOpen] = useMapPref<Record<string, boolean>>("map-plans", "open", {});
  const { open: openItem, isSelected } = useItem();
  const isOpen = (id: string) => open[id] !== false;
  const W = 290, H = 118;
  const { pos, width, height } = layoutTree(d.plans, isOpen, { w: W, h: H, gx: 76, gy: 20 });
  const shown = d.plans.filter((p) => pos[p.id]);
  const root = d.plans.find((p) => !p.parentId || !d.plans.some((x) => x.id === p.parentId));
  const person = (id: string) => ({ id, ...d.plan.people[id]! });
  const edges: MapEdge[] = shown.filter((p) => p.parentId && pos[p.parentId]).map((p) => ({ id: p.id, x1: pos[p.parentId!]!.x + W, y1: pos[p.parentId!]!.y + H / 2, x2: pos[p.id]!.x, y2: pos[p.id]!.y + H / 2, elbow: true }));
  const hasKids = (id: string) => d.plans.some((p) => p.parentId === id);
  return (
    <MapCanvas mapKey="map-plans" width={width} height={height} label={t("map.plans.box")}
      onExpandAll={() => setOpen({})} onCollapseAll={() => setOpen(root ? { [root.id]: false } : {})}
      footer={<span className="flex items-center gap-2.5"><span className="text-mut">{t("map.score")}</span><b style={{ color: "var(--st-on-tx)" }}>{t("map.score.on")}</b><span className="text-mut">·</span><b style={{ color: "var(--st-risk-tx)" }}>{t("map.score.behind")}</b><span className="text-mut">·</span><b style={{ color: "var(--st-off-tx)" }}>{t("map.score.risk")}</b></span>}>
      <MapEdges edges={edges} width={width} height={height} />
      {shown.map((p) => (
        <MapNode key={p.id} x={pos[p.id]!.x} y={pos[p.id]!.y} w={W} h={H} status={p.tone} score={p.score} title={p.name}
          sub={p === root ? t("map.plans.rootSub") : t(`unitType.${p.type}`)}
          chips={[{ text: t(p.objectives === 1 ? "map.objective1" : "map.objectivesN", { n: p.objectives }) }, ...(p.atRisk ? [{ text: t("map.atRiskN", { n: p.atRisk }), tone: "at_risk" as const }] : []), ...(p.aligned != null ? [{ text: t("map.alignedN", { n: p.aligned }) }] : [])]}
          ownerId={p.leadId} people={[...new Set([...(p.leadId ? [p.leadId] : []), ...p.people])].filter((id) => d.plan.people[id]).map(person)}
          label={t("map.plans.card", { name: p.name, score: p.score ?? "–" })}
          onOpen={() => openItem(`unit:${p.id}`)} highlight={isSelected(`unit:${p.id}`)}
          onToggle={hasKids(p.id) ? () => setOpen({ ...open, [p.id]: !isOpen(p.id) }) : undefined} open={isOpen(p.id)}
          toggleLabel={t(isOpen(p.id) ? "map.collapse" : "map.expand", { name: p.name })} />
      ))}
    </MapCanvas>
  );
}

/** Map › Objectives: one objective and everything connected to it. */
export function MapObjectives({ d }: { d: MapData }) {
  const t = useT();
  const who = useWho(d.plan);
  const company = d.plan.objectives.filter((o) => !o.unitId);
  const [id, setId] = useState(company[0]?.id ?? "");
  const o = d.plan.objectives.find((x) => x.id === id);
  if (!o) return null;
  const P = d.plan.progress;
  const block = (title: string, items: React.ReactNode[]) => (
    <section className="rounded-box border border-bd p-4"><h3 className="kicker mb-2">{title}</h3>{items.length ? <ul className="m-0 flex list-none flex-col gap-2 p-0">{items}</ul> : <p className="m-0 text-mut">—</p>}</section>
  );
  const blocked = d.blocked.find((b) => b.objectiveId === o.id);
  return (
    <ContentBox boxKey="map-objectives" title={o.name} sub={d.plan.pillars.find((p) => p.id === o.pillarId)?.name}
      actions={<Select aria-label={t("map.objective")} className="w-[320px]" options={d.plan.objectives.map((x) => ({ value: x.id, label: x.unitId ? `${x.name} · ${d.plan.units[x.unitId]}` : x.name }))} value={id} onChange={setId} />}>
      <div className="mb-4 flex items-center gap-3 pt-2"><StatusPill status={P.obj[o.id]!.status} dot label={`${t(`status.${P.obj[o.id]!.status}`)} · ${P.obj[o.id]!.progress} %`} />{who(o.ownerId)}{blocked && <StrategyChip kind="looser" label={t("map.blocked")} />}</div>
      <div className="grid grid-cols-2 gap-3">
        {block(t("plan.col.krs"), d.plan.keyResults.filter((k) => k.objectiveId === o.id).map((k) => <li key={k.id} className="flex items-center justify-between gap-2"><span>{k.name}</span><StatusPill status={k.status} dot label={`${P.kr[k.id]} %`} /></li>))}
        {block(t("map.initiatives"), d.plan.initiatives.filter((i) => i.objectiveId === o.id).map((i) => <li key={i.id} className="flex items-center justify-between gap-2"><span>{i.name}</span><StatusPill status={P.ini[i.id]!} dot label={t(`iniStatus.${i.status}`)} /></li>))}
        {block(t("map.supporting"), d.plan.objectives.filter((x) => x.supportsId === o.id).map((x) => <li key={x.id}>{x.name} <span className="text-mut">· {x.unitId ? d.plan.units[x.unitId] : ""}</span></li>))}
        {block(t("map.blockers"), (blocked?.blockers ?? []).map((b, i) => <li key={i}><b className="font-semibold">{b.blocker.name}</b> <span className="text-mut">→ {b.via.name}</span></li>))}
      </div>
    </ContentBox>
  );
}

/** Map › Viewer: every item in the plan, connected, in one list. */
export function MapViewer({ d }: { d: MapData }) {
  const t = useT();
  const who = useWho(d.plan);
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({});
  const P = d.plan.progress;
  const all = useMemo(() => [
    ...d.plan.pillars.map((x) => ({ id: x.id, type: "pillar", name: x.name, parent: "", ownerId: x.ownerId, status: P.pillar[x.id]?.status as Status | undefined })),
    ...d.plan.objectives.map((x) => ({ id: x.id, type: "objective", name: x.name, parent: d.plan.pillars.find((p) => p.id === x.pillarId)?.name ?? "", ownerId: x.ownerId, status: P.obj[x.id]?.status })),
    ...d.plan.keyResults.map((x) => ({ id: x.id, type: "key_result", name: x.name, parent: d.plan.objectives.find((o) => o.id === x.objectiveId)?.name ?? "", ownerId: x.ownerId, status: x.status })),
    ...d.plan.initiatives.map((x) => ({ id: x.id, type: "initiative", name: x.name, parent: d.plan.objectives.find((o) => o.id === x.objectiveId)?.name ?? "", ownerId: x.ownerId, status: P.ini[x.id] })),
  ], [d, P]);
  const rows = all.filter((r) => (!q || `${r.name} ${r.parent}`.toLowerCase().includes(q.toLowerCase())) && (!f.type || r.type === f.type) && (!f.owner || r.ownerId === f.owner));
  return (
    <ContentBox boxKey="map-viewer" title={t("map.viewer.box")} sub={t("plan.items", { n: rows.length })}
      bar={<FilterBar filterSetId="map-viewer" placeholder={t("plan.search")} q={q} onQ={setQ} values={f} onValues={setF} count={t("plan.items", { n: rows.length })}
        filters={[{ key: "type", label: t("inbox.type"), options: ["pillar", "objective", "key_result", "initiative"].map((x) => ({ value: x, label: t(`plan.type.${x}`) })) }, { key: "owner", label: t("plan.f.owner"), options: Object.entries(d.plan.people).map(([value, p]) => ({ value, label: p.name })) }]} />}>
      <DataTable label={t("map.viewer.box")} rows={rows} rowKey={(r) => r.id} groupPill={(r) => <TypeChip type={typeOf(r.type)} label={t(`plan.type.${r.type}`)} />} columns={[
        { key: "n", header: t("plan.col.item"), sort: (r) => r.name, cell: (r) => <b className="font-semibold">{r.name}</b> },
        { key: "p", header: t("map.partOf"), sort: (r) => r.parent, cell: (r) => <span className="text-t2">{r.parent}</span> },
        { key: "o", header: t("plan.col.owner"), cell: (r) => who(r.ownerId) },
        { key: "s", header: t("plan.col.status"), cell: (r) => (r.status ? <StatusPill status={r.status} dot label={t(`status.${r.status}`)} /> : "—") },
      ]} />
    </ContentBox>
  );
}

/** Map › Cascade (Strategy map): Columns (one column per level) or Cascade (tree). */
export function MapCascade({ d, ambition }: { d: MapData; ambition: string }) {
  const t = useT();
  const [view, setView] = useState("columns");
  const P = d.plan.progress;
  const level = (type: string, items: { id: string; name: string; status?: Status }[]) => ({ value: type, label: t(type === "ambition" ? "plan.type.ambition" : `plan.type.${type}`), items });
  const cols = [
    level("ambition", [{ id: "amb", name: ambition }]),
    level("pillar", d.plan.pillars.map((p) => ({ id: p.id, name: p.name, status: P.pillar[p.id]?.status }))),
    level("objective", d.plan.objectives.filter((o) => !o.unitId).map((o) => ({ id: o.id, name: o.name, status: P.obj[o.id]?.status }))),
    level("key_result", d.plan.keyResults.filter((k) => !d.plan.objectives.find((o) => o.id === k.objectiveId)?.unitId).map((k) => ({ id: k.id, name: k.name, status: k.status }))),
    level("initiative", d.plan.initiatives.map((i) => ({ id: i.id, name: i.name, status: P.ini[i.id] }))),
  ];
  const nodes: OutlineNode[] = [];
  nodes.push({ id: "amb", parentId: null, depth: 0, label: <><TypeChip type="ambition" label={t("plan.type.ambition")} /><b>{ambition}</b></>, cells: [] });
  for (const p of d.plan.pillars) {
    nodes.push({ id: p.id, parentId: "amb", depth: 1, label: <><TypeChip type="pillar" label={t("plan.type.pillar")} /><b className="font-semibold">{p.name}</b></>, cells: [] });
    for (const o of d.plan.objectives.filter((o) => o.pillarId === p.id && !o.unitId)) {
      nodes.push({ id: o.id, parentId: p.id, depth: 2, label: <><TypeChip type="objective" label={t("plan.type.objective")} />{o.name}</>, cells: [] });
      for (const k of d.plan.keyResults.filter((k) => k.objectiveId === o.id)) nodes.push({ id: k.id, parentId: o.id, depth: 3, label: <><TypeChip type="key_result" label={t("plan.type.key_result")} />{k.name}</>, cells: [] });
      for (const i of d.plan.initiatives.filter((i) => i.objectiveId === o.id)) nodes.push({ id: i.id, parentId: o.id, depth: 3, label: <><TypeChip type="initiative" label={t("plan.type.initiative")} />{i.name}</>, cells: [] });
    }
  }
  return (
    <ContentBox boxKey="map-cascade" title={t("map.cascade.box")} sub={t(`map.cascade.${view}`)}
      actions={<ViewSwitch label={t("map.cascade.box")} options={[{ value: "columns", label: t("map.cascade.columns") }, { value: "cascade", label: t("map.cascade.cascade") }]} value={view} onChange={setView} />}>
      {view === "columns" && <KanbanBoard label={t("map.cascade.columns")} columns={cols.map((c) => ({ value: c.value, label: c.label }))}
        cards={cols.flatMap((c) => c.items.map((i) => ({ ...i, col: c.value })))} column={(c) => c.col} cardKey={(c) => c.id}
        renderCard={(c) => <div className="flex flex-col gap-1.5 text-[14px]"><b className="font-semibold">{c.name}</b>{c.status && <StatusPill status={c.status} dot label={t(`status.${c.status}`)} />}</div>} />}
      {view === "cascade" && <OutlineTree label={t("map.cascade.cascade")} nodes={nodes} headers={[t("plan.col.item")]} />}
    </ContentBox>
  );
}

/** Map › Contributions: departments × company objectives. */
export function MapContributions({ d }: { d: MapData }) {
  const t = useT();
  const depts = d.units.filter((u) => u.type === "department");
  const company = d.plan.objectives.filter((o) => !o.unitId);
  return (
    <ContentBox boxKey="map-contrib" title={t("map.contrib.box")}>
      <table className="w-full border-collapse text-[14px]" aria-label={t("map.contrib.box")}>
        <thead><tr><th className="border-b border-bd px-2.5 py-3 text-left text-[13.5px] font-semibold text-mut">{t("plan.col.objective")}</th>{depts.map((u) => <th key={u.id} className="border-b border-bd px-2.5 py-3 text-center text-[13.5px] font-semibold text-mut">{u.name}</th>)}</tr></thead>
        <tbody>{company.map((o) => (
          <tr key={o.id} data-row={o.name} className="border-b border-bd-2">
            <td className="px-2.5 py-2.5 font-semibold">{o.name}</td>
            {depts.map((u) => { const n = d.plan.objectives.filter((x) => x.unitId === u.id && x.supportsId === o.id).length;
              return <td key={u.id} className="px-2.5 py-2.5 text-center" style={n ? { background: "var(--sel)", color: "var(--navy)", fontWeight: 700 } : undefined}>{n || "·"}</td>; })}
          </tr>
        ))}</tbody>
      </table>
    </ContentBox>
  );
}

/** Map › Risks: dependencies and blockers; clicking a blocked objective drills down to what blocks it and who owns that. */
export function MapRisks({ d }: { d: MapData }) {
  const t = useT();
  const who = useWho(d.plan);
  const { slug } = useApp();
  const [drill, setDrill] = useState<MapData["blocked"][number] | null>(null);
  const [q, setQ] = useState("");
  const deps = d.deps.filter((x) => !q || `${x.from?.name} ${x.to?.name}`.toLowerCase().includes(q.toLowerCase()));
  const chip = (s: string) => <StrategyChip kind={s === "broken" ? "looser" : s === "active" ? "sent" : "approved"} label={t(`dep.${s}`)} />;
  return (
    <>
      <ContentBox boxKey="map-blocked" title={t("map.blockedBox")} sub={t("plan.items", { n: d.blocked.length })}>
        <DataTable label={t("map.blockedBox")} rows={d.blocked} rowKey={(b) => b.objectiveId} columns={[
          { key: "n", header: t("plan.col.objective"), cell: (b) => <button onClick={() => setDrill(b)} className="font-semibold text-navy hover:underline">{b.name}</button> },
          { key: "c", header: t("map.blockers"), cell: (b) => b.blockers.map((x) => x.blocker.name).join(", ") },
          { key: "s", header: t("plan.col.status"), cell: (b) => chip(b.blockers.some((x) => x.status === "broken") ? "broken" : "active") },
        ]} />
      </ContentBox>
      <ContentBox boxKey="map-deps" title={t("map.depsBox")} bar={<FilterBar filterSetId="map-deps" placeholder={t("map.searchDeps")} q={q} onQ={setQ} count={t("map.depsCount", { b: d.deps.filter((x) => x.kind === "blocks").length, r: d.deps.filter((x) => x.status === "broken").length, n: d.deps.length })} />}>
        <DataTable label={t("map.depsBox")} rows={deps} rowKey={(x) => x.id} columns={[
          { key: "f", header: t("map.from"), cell: (x) => x.from ? <span className="flex items-center gap-2"><TypeChip type={typeOf(x.from.type)} label={t(x.from.type === "task" ? "work.task" : `plan.type.${x.from.type}`)} />{x.from.name}</span> : "—" },
          { key: "k", header: t("map.relation"), cell: (x) => t(`dep.${x.kind}`) },
          { key: "t", header: t("map.to"), cell: (x) => x.to ? <span className="flex items-center gap-2"><TypeChip type={typeOf(x.to.type)} label={t(x.to.type === "task" ? "work.task" : `plan.type.${x.to.type}`)} />{x.to.name}</span> : "—" },
          { key: "o", header: t("plan.col.owner"), cell: (x) => who(x.from?.ownerId ?? null) },
          { key: "s", header: t("plan.col.status"), cell: (x) => chip(x.status) },
        ]} />
      </ContentBox>
      {drill && (
        <Modal open onOpenChange={(o) => !o && setDrill(null)} title={drill.name}>
          <p className="m-0 text-t2">{t("map.drillLead")}</p>
          <ul data-testid="drill-down" className="m-0 flex list-none flex-col gap-3 p-0">
            {drill.blockers.map((b, i) => (
              <li key={i} className="rounded-btn border border-bd p-3">
                <div className="flex items-center gap-2"><TypeChip type={typeOf(b.blocker.type)} label={t(b.blocker.type === "task" ? "work.task" : `plan.type.${b.blocker.type}`)} /><b className="font-semibold">{b.blocker.name}</b>{chip(b.status)}</div>
                <div className="mt-1.5 flex items-center gap-2 text-[14px] text-t2">{t(`dep.${b.kind}`)} · {t("map.via")} <b className="text-ink">{b.via.name}</b></div>
                <div className="mt-1.5 flex items-center gap-2 text-[14px]"><span className="text-mut">{t("plan.col.owner")}:</span>{who(b.blocker.ownerId)}</div>
                {b.note && <p className="m-0 mt-1.5 text-[14px] text-t2">{b.note}</p>}
              </li>
            ))}
          </ul>
          <Link href={`/${slug}/map/objectives`} className="text-[14px] font-semibold text-navy hover:underline">{t("map.openObjectives")}</Link>
        </Modal>
      )}
    </>
  );
}
