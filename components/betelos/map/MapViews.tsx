"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { MapCanvas, MapNode, MapEdges, MapPill, MapBarBox, useMapPref, type MapEdge } from "./MapCanvas";
import { layoutTree } from "@/lib/domain/mapLayout";
import { passStatus, MAP_STATUS, objectiveWeb, viewerChain, riskLayout, taskStart, taskTone, contribPath } from "@/lib/domain/mapViews";
import { fmtValue } from "@/lib/domain/format";
import { FilterBar, type FilterValues, type InlineFilter } from "../FilterBar";
import { StatusPill } from "../StatusPill";
import { PersonAvatar } from "../PersonAvatar";
import { ProgressBar } from "../ProgressBar";
import { Button } from "../Button";
import { useApp, useT } from "../Strings";
import { useItem } from "../drawer/useItem";
import { cn } from "../cn";
import type { MapVM } from "@/lib/db/map";
import type { Status } from "@/lib/domain/enums";

export type MapData = MapVM;
type T = ReturnType<typeof useT>;

/** One map item, whatever its type: name, owner, status, progress and the line shown under the title on its card. */
export type MapItem = { key: string; type: "objective" | "key_result" | "initiative" | "task" | "kpi"; id: string; name: string; ownerId: string | null; status: Status; progress: number | null; line: string; unitId: string | null; due: string | null; start: string | null };

/** All items of the map, by key (type:id), with progress and status from lib/domain (via the view model). */
export function useMapItems(d: MapData) {
  const t = useT();
  return useMemo(() => {
    const P = d.plan.progress;
    const unitOfOwner = (o: { ownerId: string | null }, objId?: string) => (objId ? d.home[objId] ?? null : null) ?? null;
    const m = new Map<string, MapItem>();
    for (const o of d.plan.objectives) m.set(`objective:${o.id}`, { key: `objective:${o.id}`, type: "objective", id: o.id, name: o.name, ownerId: o.ownerId, status: P.obj[o.id]?.status ?? "not_started", progress: P.obj[o.id]?.progress ?? 0, line: "", unitId: d.home[o.id] ?? null, due: o.due, start: null });
    for (const k of d.plan.keyResults) m.set(`key_result:${k.id}`, { key: `key_result:${k.id}`, type: "key_result", id: k.id, name: k.name, ownerId: k.ownerId, status: k.status, progress: P.kr[k.id] ?? 0, line: t("map.krLine", { current: fmtValue(k.current, k.unitLabel), target: fmtValue(k.target, k.unitLabel) }), unitId: unitOfOwner(k, k.objectiveId), due: null, start: null });
    for (const i of d.plan.initiatives) m.set(`initiative:${i.id}`, { key: `initiative:${i.id}`, type: "initiative", id: i.id, name: i.name, ownerId: i.ownerId, status: P.ini[i.id] ?? "not_started", progress: i.progress, line: t("map.iniLine", { n: i.progress }), unitId: unitOfOwner(i, i.objectiveId), due: i.due, start: i.start });
    for (const x of d.tasks) { const ini = d.plan.initiatives.find((i) => i.id === x.initiativeId); m.set(`task:${x.id}`, { key: `task:${x.id}`, type: "task", id: x.id, name: x.name, ownerId: x.ownerId, status: taskTone(x.status, x.due, d.today), progress: null, line: t(`taskStatus.${x.status}`), unitId: ini ? d.home[ini.objectiveId] ?? null : null, due: x.due, start: null }); }
    for (const k of d.kpis) m.set(`kpi:${k.id}`, { key: `kpi:${k.id}`, type: "kpi", id: k.id, name: k.name, ownerId: k.ownerId, status: k.status, progress: null, line: t("map.kpiLine", { value: fmtValue(k.value, k.unitLabel), target: fmtValue(k.target, k.unitLabel) }), unitId: k.objectiveId ? d.home[k.objectiveId] ?? null : null, due: null, start: null });
    return m;
  }, [d, t]);
}

/** The type line of a card: "Company objective", "Department objective", "Key result" … */
function typeLine(t: T, d: MapData, it: MapItem) {
  if (it.type !== "objective") return t(`plan.type.${it.type}`);
  const u = d.units.find((x) => x.id === it.unitId);
  return !u || !u.parentId ? t("map.type.company") : t("map.type.unit", { type: t(`unitType.${u.type}`) });
}

/** The filter line every Map page shares (prototype mFbar): search, page pickers, Filter (status), count and + New objective. */
export function MapBar({ id, placeholder, q, onQ, values, onValues, inline = [], count, extra, status = true, newObjective = true }: {
  id: string; placeholder?: string; q: string; onQ: (q: string) => void; values: FilterValues; onValues: (v: FilterValues) => void; inline?: InlineFilter[]; count: string; extra?: React.ReactNode; status?: boolean; newObjective?: boolean;
}) {
  const t = useT();
  const { slug } = useApp();
  return (
    <FilterBar filterSetId={id} placeholder={placeholder ?? t("map.search")} q={q} onQ={onQ} values={values} onValues={onValues} inline={inline} count={count}
      filters={status ? [{ key: "st", label: t("map.f.status"), options: MAP_STATUS.map((x) => ({ value: x, label: x === "att" ? t("map.st.att") : t(`status.${x}`) })) }] : []}
      action={<>{extra}{newObjective && <Link prefetch={false} href={`/${slug}/strategy/plan?new=objective`} className="inline-flex h-9 items-center rounded-btn border border-navy bg-navy px-3.5 text-[14.5px] font-semibold text-white hover:opacity-90">{t("plan.newObjective")}</Link>}</>} />
  );
}
const matches = (q: string, ...s: (string | null | undefined)[]) => !q || s.some((x) => x?.toLowerCase().includes(q.toLowerCase()));

/** A map card for one item (prototype mCard2): plan, name and owner, type, progress, status. */
function ItemCard({ d, it, x, y, w, h, t, onOpen, highlight, dim, kicker, extra }: { d: MapData; it: MapItem; x: number; y: number; w: number; h: number; t: T; onOpen: () => void; highlight?: boolean; dim?: boolean; kicker?: string; extra?: string }) {
  const p = it.ownerId ? d.plan.people[it.ownerId] : null;
  const k = ({ on_track: "on", at_risk: "risk", off_track: "off", completed: "done", not_started: "ns" } as const)[it.status];
  return (
    <MapNode x={x} y={y} w={w} h={h} status={it.status} title={it.name} dataKey={it.key} label={`${typeLine(t, d, it)} · ${t(`status.${it.status}`)}`}
      kicker={kicker ?? (it.unitId ? d.units.find((u) => u.id === it.unitId)?.name : undefined)} highlight={highlight} dim={dim} onOpen={onOpen}
      kickerRight={p ? <PersonAvatar initials={p.initials} color={p.color} size={20} /> : undefined}
      body={<span className="flex flex-col gap-1.5 text-[12.5px]">
        <span className="text-t2">{typeLine(t, d, it)}</span>
        {it.line && <span className="text-ink">{it.line}</span>}
        {it.progress != null && <ProgressBar value={it.progress} status={it.status} width={w - 32} label={it.name} />}
        <span className="mt-0.5 flex items-center justify-between gap-2 text-mut"><span className="truncate">{extra}</span><b className="whitespace-nowrap font-bold" style={{ color: `var(--st-${k}-tx)` }}>{t(`status.${it.status}`)}</b></span>
      </span>} />
  );
}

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
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({});
  return (
    <MapCanvas mapKey="map-plans" width={width} height={height} label={t("map.plans.box")}
      bar={<MapBar id="map-plans" q={q} onQ={setQ} values={f} onValues={setF} count={t("map.plansN", { n: shown.length })} />}
      onExpandAll={() => setOpen({})} onCollapseAll={() => setOpen(root ? { [root.id]: false } : {})}
      footer={<span className="flex items-center gap-2.5"><span className="text-mut">{t("map.score")}</span><b style={{ color: "var(--st-on-tx)" }}>{t("map.score.on")}</b><span className="text-mut">·</span><b style={{ color: "var(--st-risk-tx)" }}>{t("map.score.behind")}</b><span className="text-mut">·</span><b style={{ color: "var(--st-off-tx)" }}>{t("map.score.risk")}</b></span>}>
      <MapEdges edges={edges} width={width} height={height} />
      {shown.map((p) => (
        <MapNode key={p.id} x={pos[p.id]!.x} y={pos[p.id]!.y} w={W} h={H} status={p.tone} score={p.score} title={p.name}
          sub={p === root ? t("map.plans.rootSub") : t(`unitType.${p.type}`)}
          chips={[{ text: t(p.objectives === 1 ? "map.objective1" : "map.objectivesN", { n: p.objectives }) }, ...(p.atRisk ? [{ text: t("map.atRiskN", { n: p.atRisk }), tone: "at_risk" as const }] : []), ...(p.aligned != null ? [{ text: t("map.alignedN", { n: p.aligned }) }] : [])]}
          ownerId={p.leadId} people={[...new Set([...(p.leadId ? [p.leadId] : []), ...p.people])].filter((id) => d.plan.people[id]).map(person)}
          label={t("map.plans.card", { name: p.name, score: p.score ?? "–" })}
          onOpen={() => openItem(`unit:${p.id}`)} highlight={isSelected(`unit:${p.id}`)} dim={!passStatus(f.st, p.tone) || !matches(q, p.name)}
          onToggle={hasKids(p.id) ? () => setOpen({ ...open, [p.id]: !isOpen(p.id) }) : undefined} open={isOpen(p.id)}
          toggleLabel={t(isOpen(p.id) ? "map.collapse" : "map.expand", { name: p.name })} />
      ))}
    </MapCanvas>
  );
}

/** The ?obj= / ?sel= style URL value of a map page (so the page title and reloads follow it). */
function useUrlValue(name: string): [string | null, (v: string | null) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  return [params.get(name), (v) => { const q = new URLSearchParams(params); if (v) q.set(name, v); else q.delete(name); router.replace(`${path}?${q}`, { scroll: false }); }];
}

/**
 * Map › Objectives (prototype vMDrill, Map v2): one objective in the middle; its plan above; what it contributes to on the left;
 * relationships and contributors on the right; measures and actions below. Count pills fold a branch; clicking an objective re-centres on it.
 */
export function MapObjectives({ d, objectiveId }: { d: MapData; objectiveId: string }) {
  const t = useT();
  const items = useMapItems(d);
  const { open: openItem, isSelected } = useItem();
  const [, setObj] = useUrlValue("obj");
  const [fold, setFold] = useMapPref<Record<string, boolean>>("map-objectives", "fold", {});
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({});
  const c = items.get(`objective:${objectiveId}`);
  if (!c) return null;
  const w = objectiveWeb(objectiveId, { objectives: d.plan.objectives, keyResults: d.plan.keyResults, initiatives: d.plan.initiatives, kpis: d.kpis, deps: d.deps, krLead: d.krLead });
  const pass = (it: MapItem | undefined): it is MapItem => !!it && passStatus(f.st, it.status);
  const list = (keys: string[]) => keys.map((k) => items.get(k)).filter(pass);
  const target = list(w.target.map((id) => `objective:${id}`));
  const ctb = list(w.contributors.map((id) => `objective:${id}`));
  const meas = list(w.measures.map((id) => `key_result:${id}`));
  const acts = list(w.actions.map((id) => `initiative:${id}`));
  const rel = w.rel.map((r) => ({ ...r, it: items.get(`${r.type}:${r.id}`) })).filter((r) => pass(r.it)).slice(0, 4);
  const open = (k: string) => fold[k] !== true;
  const toggle = (k: string) => setFold({ ...fold, [k]: open(k) });
  const CW = 250, CH = 150, cx = 560, cy = 380, CCW = 270, ST = 172;
  const ccx = cx + CCW / 2;
  const unit = d.units.find((u) => u.id === c.unitId);
  const lead = unit?.leadId ? d.plan.people[unit.leadId] : null;
  const edges: MapEdge[] = [];
  const cards: React.ReactNode[] = [];
  const pills: React.ReactNode[] = [];
  const click = (it: MapItem) => () => (it.type === "objective" && it.id !== objectiveId ? setObj(it.id) : openItem(it.key));
  const card = (it: MapItem, x: number, y: number, extra?: { kicker?: string; note?: string; w?: number }) =>
    cards.push(<ItemCard key={`${it.key}@${x},${y}`} d={d} it={it} x={x} y={y} w={extra?.w ?? CW} h={CH} t={t} onOpen={click(it)} highlight={isSelected(it.key)} dim={!matches(q, it.name)} extra={extra?.note ?? counts(it)} />);
  const counts = (it: MapItem) => {
    if (it.type === "objective") return t("map.objCounts", { k: d.plan.keyResults.filter((k) => k.objectiveId === it.id).length, i: d.plan.initiatives.filter((i) => i.objectiveId === it.id).length });
    if (it.type === "initiative") { const ts = d.tasks.filter((x) => x.initiativeId === it.id); return t("map.openTasks", { open: ts.filter((x) => x.status !== "done").length, n: ts.length }); }
    return "";
  };
  // centre and plan
  cards.push(<ItemCard key="centre" d={d} it={c} x={cx} y={cy} w={CCW} h={CH} t={t} onOpen={() => openItem(c.key)} highlight extra={counts(c)} />);
  if (unit) {
    const planTop = 70;
    edges.push({ id: "plan", x1: ccx, y1: cy, x2: ccx, y2: planTop + 96, vertical: true });
    pills.push(<MapPill key="p-plan" x={ccx} y={(cy + planTop + 96) / 2} text={t("map.web.plan", { n: 1 })} open={open("plan")} onToggle={() => toggle("plan")} label={t("map.web.fold")} />);
    if (open("plan")) cards.push(<MapNode key="plan" x={cx + 10} y={planTop} w={CW} h={96} status="not_started" kicker={unit.parentId ? t("map.planOf", { type: t(`unitType.${unit.type}`) }) : t("map.companyPlan")} title={unit.name}
      label={unit.name} onOpen={() => openItem(`unit:${unit.id}`)} highlight={isSelected(`unit:${unit.id}`)} ownerId={unit.leadId} people={lead && unit.leadId ? [{ id: unit.leadId, ...lead }] : []} />);
  }
  // left: what it contributes to
  if (target.length) {
    const px = cx - 90;
    pills.push(<MapPill key="p-tgt" x={px} y={cy + 60} text={t("map.web.target")} open={open("tgt")} onToggle={() => toggle("tgt")} label={t("map.web.fold")} />);
    edges.push({ id: "tgt-0", x1: cx, y1: cy + 60, x2: px + 50, y2: cy + 60 });
    if (open("tgt")) target.forEach((it, i) => { const y = cy + i * ST; card(it, 40, y); edges.push({ id: `tgt-${it.key}`, x1: px - 50, y1: cy + 60, x2: 40 + CW, y2: y + 60 }); });
  }
  // right: relationships (top) and contributors
  const RX = cx + CCW + 220, PX = cx + CCW + 100;
  if (rel.length) {
    pills.push(<MapPill key="p-rel" x={PX} y={cy + 20} text={t("map.web.rel", { n: rel.length })} open={open("rel")} onToggle={() => toggle("rel")} label={t("map.web.fold")} />);
    edges.push({ id: "rel-0", x1: cx + CCW, y1: cy + 40, x2: PX - 60, y2: cy + 20, dashed: true });
    if (open("rel")) rel.forEach((r, i) => { const y = 40 + i * ST; card(r.it!, RX, y, { note: t(`map.rel.${r.label}`) }); edges.push({ id: `rel-${r.it!.key}`, x1: PX + 60, y1: cy + 20, x2: RX, y2: y + 60, dashed: true, tone: r.label === "blocks" ? "off" : undefined }); });
  }
  if (ctb.length) {
    const y0 = Math.max(cy + 40, (open("rel") ? rel.length : 0) * ST + 20);
    pills.push(<MapPill key="p-ctb" x={PX} y={cy + 100} text={t("map.web.contributors", { n: ctb.length })} open={open("ctb")} onToggle={() => toggle("ctb")} label={t("map.web.fold")} />);
    edges.push({ id: "ctb-0", x1: cx + CCW, y1: cy + 100, x2: PX - 60, y2: cy + 100 });
    if (open("ctb")) ctb.forEach((it, i) => { const y = y0 + i * ST; card(it, RX, y); edges.push({ id: `ctb-${it.key}`, x1: PX + 60, y1: cy + 100, x2: RX, y2: y + 60 }); });
  }
  // below: measures and actions
  const by = cy + CH + 120;
  const branch = (key: string, list: MapItem[], x: number, text: string) => {
    if (!list.length) return;
    edges.push({ id: `${key}-0`, x1: ccx, y1: cy + CH, x2: x + CW / 2, y2: by - 4, vertical: true, elbow: true });
    pills.push(<MapPill key={`p-${key}`} x={x + CW / 2} y={by - 40} text={text} open={open(key)} onToggle={() => toggle(key)} label={t("map.web.fold")} />);
    if (open(key)) list.forEach((it, i) => { const y = by + i * ST; card(it, x, y); if (i) edges.push({ id: `${key}-${i}`, x1: x + CW / 2, y1: y - ST + CH, x2: x + CW / 2, y2: y, vertical: true }); });
  };
  branch("meas", meas, cx - 170, t("map.web.measures", { n: meas.length }));
  branch("acts", acts, cx + 130, t("map.web.actions", { n: acts.length }));
  const W = RX + CW + 40;
  const H = Math.max(cy + CH + 40, by + Math.max(open("meas") ? meas.length : 0, open("acts") ? acts.length : 0, 1) * ST + 20, (open("ctb") ? ctb.length : 0) * ST + cy + 80);
  const keys = ["plan", "tgt", "rel", "ctb", "meas", "acts"];
  return (
    <MapCanvas key={objectiveId} mapKey="map-objectives" width={W} height={H} label={c.name}
      onExpandAll={() => setFold({})} onCollapseAll={() => setFold(Object.fromEntries(keys.map((k) => [k, true])))}
      bar={<MapBar id="map-objectives" q={q} onQ={setQ} values={{ ...f, obj: objectiveId }} onValues={(v) => { if (v.obj && v.obj !== objectiveId) setObj(v.obj); setF({ st: v.st ?? "" }); }}
        inline={[{ key: "obj", label: t("map.objective"), options: d.plan.objectives.map((o) => ({ value: o.id, label: o.name })) }]}
        count={t("map.itemsN", { n: cards.length })} />}>
      <MapEdges edges={edges} width={W} height={H} />
      {cards}
      {pills}
    </MapCanvas>
  );
}

/**
 * Map › Viewer (prototype vMView): lanes Objectives (with Key results below) · Initiatives · Tasks · Detail.
 * Clicking a card lights up its chain and dims the rest; the Detail lane shows what was picked and its alignment.
 */
export function MapViewer({ d }: { d: MapData }) {
  const t = useT();
  const items = useMapItems(d);
  const { open: openItem } = useItem();
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({});
  const [more, setMore] = useState<Record<string, boolean>>({});
  const objs = d.plan.objectives.filter((o) => {
    const it = items.get(`objective:${o.id}`)!;
    if (!passStatus(f.st, it.status)) return false;
    const inis = d.plan.initiatives.filter((i) => i.objectiveId === o.id);
    return matches(q, o.name) || d.plan.keyResults.some((k) => k.objectiveId === o.id && matches(q, k.name)) || inis.some((i) => matches(q, i.name) || d.tasks.some((x) => x.initiativeId === i.id && matches(q, x.name)));
  });
  const krs = objs.flatMap((o) => d.plan.keyResults.filter((k) => k.objectiveId === o.id));
  const inis = objs.flatMap((o) => d.plan.initiatives.filter((i) => i.objectiveId === o.id));
  const tasksOf = (i: string) => d.tasks.filter((x) => x.initiativeId === i).sort((a, b) => (a.status === "done" ? 1 : 0) - (b.status === "done" ? 1 : 0));
  const nTasks = inis.reduce((a, i) => a + tasksOf(i.id).length, 0);
  // Opens on the first initiative of the first off-track objective (prototype S.svk).
  const first = useMemo(() => { const o = d.plan.objectives.find((x) => d.plan.progress.obj[x.id]?.status === "off_track") ?? d.plan.objectives[0]; const i = o && d.plan.initiatives.find((x) => x.objectiveId === o.id); return i ? `initiative:${i.id}` : o ? `objective:${o.id}` : null; }, [d]);
  const [sel, setSel] = useState<string | null>(first);
  const R = viewerChain(sel, { keyResults: d.plan.keyResults, initiatives: d.plan.initiatives, tasks: d.tasks, iniKr: d.iniKr });
  const state = (k: string) => (sel === k ? "on" : R ? (R.has(k) ? "lit" : "dim") : "");
  const who = (id: string | null) => (id ? d.plan.people[id]?.name ?? "" : "");
  const date = (x: string | null) => (x ? new Date(x).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : t("map.noDate"));
  const Card = ({ k, children, className }: { k: string; children: React.ReactNode; className?: string }) => (
    <button type="button" data-item-key={k} data-state={state(k) || undefined} onClick={() => setSel(sel === k ? null : k)} aria-pressed={sel === k}
      className={cn("flex w-full flex-col gap-1.5 rounded-box border bg-white p-3 text-left shadow-box outline-none transition-opacity hover:shadow-pop focus-visible:ring-2 focus-visible:ring-navy", sel === k ? "border-2 border-navy" : "border-bd", state(k) === "dim" && "opacity-40", className)}>{children}</button>
  );
  const head = (it: MapItem, label: string) => <span className="flex items-center justify-between gap-2"><span className="text-[12px] text-mut">{label}</span><StatusPill status={it.status} label={t(`status.${it.status}`)} /></span>;
  const Lane = ({ title, n, children }: { title: string; n: number; children: React.ReactNode }) => (
    <section className="flex min-w-0 flex-col gap-2.5" aria-label={title}><h3 className="kicker m-0 flex justify-between border-b-2 border-ink pb-1.5">{title}<span className="text-mut">{n}</span></h3>{children}</section>
  );
  const picked = sel ? items.get(sel) : undefined;
  const pickedIni = picked?.type === "initiative" ? picked.id : picked?.type === "task" ? d.tasks.find((x) => x.id === picked.id)?.initiativeId ?? null : null;
  const align = (() => {
    if (!picked) return null;
    const objId = picked.type === "objective" ? picked.id : picked.type === "key_result" ? d.plan.keyResults.find((k) => k.id === picked.id)?.objectiveId : pickedIni ? d.plan.initiatives.find((i) => i.id === pickedIni)?.objectiveId : null;
    const kr = pickedIni ? d.iniKr[pickedIni] : picked.type === "key_result" ? picked.id : null;
    return { obj: objId ? items.get(`objective:${objId}`) : undefined, kr: kr ? items.get(`key_result:${kr}`) : undefined, tasks: pickedIni ? tasksOf(pickedIni).map((x) => items.get(`task:${x.id}`)!) : [] };
  })();
  const row = (it: MapItem | undefined) => it && <button type="button" key={it.key} onClick={() => openItem(it.key)} className="flex items-center justify-between gap-2 py-1 text-left text-[13.5px] text-ink hover:text-navy"><span className="truncate">{it.name}</span><StatusPill status={it.status} label={t(`status.${it.status}`)} /></button>;
  return (
    <>
      <MapBarBox><MapBar id="map-viewer" q={q} onQ={setQ} values={f} onValues={setF} count={t("map.viewer.count", { o: objs.length, k: krs.length, i: inis.length, n: nTasks })}
        extra={sel ? <Button onClick={() => setSel(null)}>{t("map.clear")}</Button> : undefined} /></MapBarBox>
      <div data-map="map-viewer" className="mb-5 grid grid-cols-[1fr_1fr_1fr_1.15fr] items-start gap-5">
        <Lane title={t("map.lane.objectives")} n={objs.length}>
          {objs.map((o) => { const it = items.get(`objective:${o.id}`)!; return (
            <Card key={o.id} k={it.key}>{head(it, t("plan.type.objective"))}<b className="text-[14.5px] text-ink">{o.name}</b>
              <span className="flex items-center gap-2 text-[12.5px] text-mut"><span className="flex-1"><ProgressBar value={it.progress ?? 0} status={it.status} width={150} label={o.name} /></span>{it.progress}%{o.ownerId && d.plan.people[o.ownerId] && <PersonAvatar initials={d.plan.people[o.ownerId]!.initials} color={d.plan.people[o.ownerId]!.color} size={20} />}</span></Card>); })}
          {!objs.length && <p className="m-0 text-mut">{t("map.nothing")}</p>}
          <h3 className="kicker m-0 mt-3 flex justify-between border-b-2 border-ink pb-1.5">{t("map.lane.krs")}<span className="text-mut">{krs.length}</span></h3>
          {krs.map((k) => { const it = items.get(`key_result:${k.id}`)!; return (
            <Card key={k.id} k={it.key} className="py-2"><span className="flex justify-between gap-2 text-[13px]"><span className="truncate text-ink">{k.name}</span><span className="whitespace-nowrap text-mut">{fmtValue(k.current, k.unitLabel)} · {it.progress}%</span></span><ProgressBar value={it.progress ?? 0} status={it.status} width={220} label={k.name} /></Card>); })}
        </Lane>
        <Lane title={t("map.lane.inis")} n={inis.length}>
          {inis.map((i) => { const it = items.get(`initiative:${i.id}`)!; return (
            <Card key={i.id} k={it.key}>{head(it, t("plan.type.initiative"))}<b className="text-[14px] text-ink">{i.name}</b>
              <span className="grid grid-cols-3 gap-1 text-[12.5px]"><span><span className="block text-mut">{t("map.owner")}</span>{who(i.ownerId)}</span><span><span className="block text-mut">{t("map.due")}</span>{date(i.due)}</span><span><span className="block text-mut">{t("map.progress")}</span>{i.progress}%</span></span>
              <ProgressBar value={i.progress} status={it.status} width={220} label={i.name} /></Card>); })}
        </Lane>
        <Lane title={t("map.lane.tasks")} n={nTasks}>
          {inis.map((i) => { const all = tasksOf(i.id); const shown = more[i.id] ? all : all.slice(0, 4); const ik = `initiative:${i.id}`; return (
            <div key={i.id} className={cn("flex flex-col gap-2 rounded-box p-2", state(ik) === "on" || state(ik) === "lit" ? "bg-sel" : "", state(ik) === "dim" && "opacity-40")}>
              <div className="flex justify-between text-[12.5px] font-semibold text-t2">{i.name}<span className="text-mut">{all.length}</span></div>
              {shown.map((x) => { const it = items.get(`task:${x.id}`)!; return (
                <Card key={x.id} k={it.key} className="py-2">{x.status === "done" ? <span className="text-[12px] text-mut">{t("taskStatus.done")} · {who(x.ownerId)}</span> : head(it, `${date(x.due)} · ${who(x.ownerId)}`)}<span className={cn("truncate text-[13.5px] text-ink", x.status === "done" && "text-mut line-through")}>{x.name}</span></Card>); })}
              {!all.length && <span className="text-[12.5px] text-mut">{t("map.noTasks")}</span>}
              {all.length > 4 && !more[i.id] && <button type="button" onClick={() => setMore({ ...more, [i.id]: true })} className="rounded-btn border border-dashed border-ibd py-1.5 text-[12.5px] font-semibold text-navy">{t("map.moreTasks", { n: all.length - 4 })}</button>}
            </div>); })}
        </Lane>
        <Lane title={t("map.lane.detail")} n={picked ? 1 : 0}>
          {picked ? (
            <>
              <section className="flex flex-col gap-2 rounded-box border border-bd bg-white p-4 shadow-box" data-testid="viewer-detail">
                <span className="flex items-center justify-between"><span className="kicker">{t("map.details", { type: t(`plan.type.${picked.type}`) })}</span><StatusPill status={picked.status} label={t(`status.${picked.status}`)} /></span>
                <b className="text-[18px] text-ink">{picked.name}</b>
                <span className="grid grid-cols-2 gap-2 text-[13px]"><span><span className="block text-mut">{t("map.owner")}</span>{who(picked.ownerId) || "—"}</span><span><span className="block text-mut">{t("map.due")}</span>{date(picked.due)}</span>
                  {picked.line && <span><span className="block text-mut">{t("map.current")}</span>{picked.line}</span>}{picked.progress != null && <span><span className="block text-mut">{t("map.progress")}</span>{picked.progress}%</span>}</span>
                <Button onClick={() => openItem(picked.key)}>{t("map.openFull")}</Button>
              </section>
              {align && (
                <section className="flex flex-col gap-1 rounded-box border border-bd bg-white p-4 shadow-box" data-testid="viewer-alignment">
                  <span className="kicker mb-1">{t("map.alignment")}</span>
                  {align.obj && picked.type !== "objective" && <><b className="text-[13px]">{t("map.contributesTo")}</b>{row(align.obj)}</>}
                  {align.kr && picked.type !== "key_result" && <><b className="mt-2 text-[13px]">{t("map.movesKr")}</b>{row(align.kr)}</>}
                  {align.tasks.length > 0 && <><b className="mt-2 text-[13px]">{t("map.lane.tasks")}</b>{align.tasks.map(row)}</>}
                </section>
              )}
            </>
          ) : <p className="m-0 text-mut">{t("map.pickHint")}</p>}
        </Lane>
      </div>
    </>
  );
}

const LEVELS = ["ambition", "pillar", "objective", "key_result", "initiative", "task"] as const;
/**
 * Map › Cascade (prototype vMap / vMapCascade): ambition → pillars → objectives → key results → initiatives → tasks as a tree,
 * left to right or top down. Objectives start folded; the count on a card's toggle is the number of items below it.
 */
export function MapCascade({ d, ambition }: { d: MapData; ambition: { text: string; ownerId: string | null; progress: number } | null }) {
  const t = useT();
  const items = useMapItems(d);
  const { open: openItem, isSelected, selected } = useItem();
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({ depth: "6", orient: "h" });
  const [folded, setFolded] = useMapPref<Record<string, boolean>>("map-cascade", "fold", Object.fromEntries(d.plan.objectives.map((o) => [`objective:${o.id}`, true])));
  const depth = Number(f.depth || 6), vert = f.orient === "v";
  type N = { id: string; parentId: string | null; level: number; it?: MapItem; name: string; ownerId: string | null; progress: number; status: Status };
  const nodes: N[] = [];
  const add = (n: N) => { if (n.level < depth) nodes.push(n); };
  add({ id: "ambition", parentId: null, level: 0, name: ambition?.text ?? "", ownerId: ambition?.ownerId ?? null, progress: ambition?.progress ?? d.plan.progress.plan.progress, status: d.plan.progress.plan.status });
  for (const p of d.plan.pillars) {
    const pk = `pillar:${p.id}`;
    add({ id: pk, parentId: "ambition", level: 1, name: p.name, ownerId: p.ownerId, progress: d.plan.progress.pillar[p.id]?.progress ?? 0, status: d.plan.progress.pillar[p.id]?.status ?? "not_started" });
    for (const o of d.plan.objectives.filter((x) => x.pillarId === p.id && !x.unitId)) {
      const it = items.get(`objective:${o.id}`)!;
      if (!passStatus(f.st, it.status)) continue;
      add({ id: it.key, parentId: pk, level: 2, it, name: it.name, ownerId: it.ownerId, progress: it.progress ?? 0, status: it.status });
      for (const k of d.plan.keyResults.filter((x) => x.objectiveId === o.id)) {
        const kt = items.get(`key_result:${k.id}`)!;
        add({ id: kt.key, parentId: it.key, level: 3, it: kt, name: kt.name, ownerId: kt.ownerId, progress: kt.progress ?? 0, status: kt.status });
        for (const i of d.plan.initiatives.filter((x) => d.iniKr[x.id] === k.id)) addIni(i.id, kt.key);
      }
      for (const i of d.plan.initiatives.filter((x) => x.objectiveId === o.id && !d.iniKr[x.id])) addIni(i.id, it.key);
    }
  }
  function addIni(id: string, parent: string) {
    const it = items.get(`initiative:${id}`)!;
    add({ id: it.key, parentId: parent, level: 4, it, name: it.name, ownerId: it.ownerId, progress: it.progress ?? 0, status: it.status });
    for (const x of d.tasks.filter((y) => y.initiativeId === id)) { const tt = items.get(`task:${x.id}`)!; add({ id: tt.key, parentId: it.key, level: 5, it: tt, name: tt.name, ownerId: tt.ownerId, progress: x.status === "done" ? 100 : 0, status: tt.status }); }
  }
  const below = (id: string): number => nodes.filter((n) => n.parentId === id).reduce((a, n) => a + 1 + below(n.id), 0);
  const isOpen = (id: string) => !folded[id];
  const NW = vert ? 212 : 236, NH = 84;
  const L = vert ? layoutTree(nodes, isOpen, { w: NH, h: NW, gx: 80, gy: 16, pad: 40 }) : layoutTree(nodes, isOpen, { w: NW, h: NH, gx: 84, gy: 16, pad: 40 });
  const pos = Object.fromEntries(Object.entries(L.pos).map(([id, p]) => [id, vert ? { x: p.y + 110, y: p.x, depth: p.depth } : { x: p.x, y: p.y + 30, depth: p.depth }]));
  const W = vert ? L.height + 130 : L.width, H = vert ? L.width : L.height + 30;
  const shown = nodes.filter((n) => pos[n.id]);
  const path = new Set<string>();
  for (let x = shown.find((n) => n.id === selected); x; x = shown.find((n) => n.id === x!.parentId)) path.add(x.id);
  const edges: MapEdge[] = shown.filter((n) => n.parentId && pos[n.parentId]).map((n) => {
    const a = pos[n.parentId!]!, b = pos[n.id]!;
    return vert ? { id: n.id, x1: a.x + NW / 2, y1: a.y + NH, x2: b.x + NW / 2, y2: b.y, vertical: true, tone: path.has(n.id) ? "hot" : undefined } : { id: n.id, x1: a.x + NW, y1: a.y + NH / 2, x2: b.x, y2: b.y + NH / 2, tone: path.has(n.id) ? "hot" : undefined };
  });
  const levelsShown = Math.min(depth, LEVELS.length);
  return (
    <MapCanvas key={`${vert}`} mapKey={`map-cascade-${vert ? "v" : "h"}`} width={W} height={H} label={t("map.title.cascade")}
      onExpandAll={() => setFolded({})} onCollapseAll={() => setFolded(Object.fromEntries(d.plan.objectives.map((o) => [`objective:${o.id}`, true])))}
      bar={<MapBar id="map-cascade" q={q} onQ={setQ} values={f} onValues={(v) => setF({ depth: v.depth || "6", orient: v.orient || "h", st: v.st ?? "" })}
        inline={[{ key: "depth", label: t("map.levels"), options: [6, 5, 4, 3, 2].map((n) => ({ value: String(n), label: t(`map.depth.${n}`) })) }, { key: "orient", label: t("map.orient"), options: [{ value: "h", label: t("map.orient.h") }, { value: "v", label: t("map.orient.v") }] }]}
        count={t("map.levelsShown", { n: levelsShown, total: LEVELS.length })} />}>
      {LEVELS.slice(0, levelsShown).map((lv, i) => (
        <span key={lv} className="kicker absolute" style={vert ? { left: 16, top: 40 + i * (NH + 80) + NH / 2 - 8 } : { left: 40 + i * (NW + 84), top: 16 }}>{t(`map.lvl.${lv}`)}</span>
      ))}
      <MapEdges edges={edges} width={W} height={H} />
      {shown.map((n) => {
        const p = pos[n.id]!, owner = n.ownerId ? d.plan.people[n.ownerId] : null, kids = below(n.id);
        const typ = n.level === 0 ? "ambition" : n.id.split(":")[0]!;
        const key = n.level === 0 ? null : n.id;
        return (
          <MapNode key={n.id} x={p.x} y={p.y} w={NW} h={NH} status={n.status} kicker={t(`plan.type.${typ}`)} title={n.name} label={n.name} dataKey={n.id}
            dim={!!q && !matches(q, n.name)} highlight={!!key && isSelected(key)} onOpen={key ? () => openItem(key) : undefined}
            body={<span className="flex items-center gap-2 text-[12.5px] text-t2">{owner && <PersonAvatar initials={owner.initials} color={owner.color} size={18} />}<span className="min-w-0 flex-1 truncate">{owner?.name}</span><ProgressBar value={n.progress} status={n.status} width={56} label={n.name} /><b className="w-9 text-right">{n.progress}%</b></span>}
            onToggle={kids ? () => setFolded({ ...folded, [n.id]: isOpen(n.id) }) : undefined} open={isOpen(n.id)} toggleText={kids ? String(kids) : undefined}
            toggleLabel={t(isOpen(n.id) ? "map.collapse" : "map.expand", { name: n.name })} />
        );
      })}
    </MapCanvas>
  );
}

/**
 * Map › Contributions (prototype vMContrib): one lane per top-level unit, its objectives as cards, arrows from each
 * objective to the one it contributes to. The selected objective lights up its path.
 */
export function MapContributions({ d }: { d: MapData }) {
  const t = useT();
  const items = useMapItems(d);
  const { open: openItem, isSelected, selected } = useItem();
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({});
  const objs = d.plan.objectives.filter((o) => matches(q, o.name) && passStatus(f.st, items.get(`objective:${o.id}`)!.status));
  const lanes = [...new Set(objs.map((o) => d.lane[o.id]))].map((id) => d.units.find((u) => u.id === id)).filter((u): u is MapData["units"][number] => !!u);
  // Lanes in organisation order (root first, then its units as listed).
  lanes.sort((a, b) => d.units.indexOf(a) - d.units.indexOf(b));
  const LH = 132, CW = 230, CH = 104, GX = 36, X0 = 190;
  const pos: Record<string, { x: number; y: number }> = {};
  let W = 900;
  lanes.forEach((u, li) => objs.filter((o) => d.lane[o.id] === u.id).forEach((o, oi) => { pos[o.id] = { x: X0 + oi * (CW + GX), y: li * LH + 14 }; W = Math.max(W, X0 + (oi + 1) * (CW + GX) + 20); }));
  const links = objs.filter((o) => o.supportsId && pos[o.supportsId] && pos[o.id]);
  const H = Math.max(300, lanes.length * LH + 20);
  const selObj = selected?.startsWith("objective:") ? selected.slice(10) : null;
  const on = contribPath(selObj && pos[selObj] ? selObj : null, d.plan.objectives);
  const edges: MapEdge[] = links.map((o) => {
    const a = pos[o.id]!, b = pos[o.supportsId!]!;
    const same = a.y === b.y, up = b.y < a.y;
    const lit = !!on && on.has(o.id) && on.has(o.supportsId!);
    return same ? { id: o.id, x1: a.x + CW, y1: a.y + CH / 2, x2: b.x, y2: b.y + CH / 2, tone: lit ? "hot" : undefined, dim: !!on && !lit }
      : { id: o.id, x1: a.x + CW / 2, y1: up ? a.y : a.y + CH, x2: b.x + CW / 2, y2: up ? b.y + CH : b.y, vertical: true, tone: lit ? "hot" : undefined, dim: !!on && !lit };
  });
  return (
    <MapCanvas mapKey="map-contrib" width={W} height={H} label={t("map.title.contributions")} initialZoom={0.7}
      bar={<MapBar id="map-contrib" placeholder={t("map.searchObjectives")} q={q} onQ={setQ} values={f} onValues={setF} newObjective={false} count={t("map.contrib.count", { o: objs.length, c: links.length })} />}>
      {lanes.map((u, li) => (
        <div key={u.id} data-lane={u.name} className="absolute left-0 border-t border-bd-2" style={{ top: li * LH, width: W, height: LH }}>
          <span className="kicker absolute left-5 top-3 w-[150px] whitespace-normal">{u.name}</span>
        </div>
      ))}
      <MapEdges edges={edges} width={W} height={H} />
      {objs.filter((o) => pos[o.id]).map((o) => {
        const it = items.get(`objective:${o.id}`)!, owner = o.ownerId ? d.plan.people[o.ownerId] : null, k = d.plan.keyResults.filter((x) => x.objectiveId === o.id).length;
        return (
          <MapNode key={o.id} x={pos[o.id]!.x} y={pos[o.id]!.y} w={CW} h={CH} status={it.status} kicker={t("plan.type.objective")} title={o.name} label={o.name} dataKey={it.key}
            kickerRight={<b className="text-[11px] uppercase" style={{ color: `var(--st-${({ on_track: "on", at_risk: "risk", off_track: "off", completed: "done", not_started: "ns" } as const)[it.status]}-tx)` }}>{t(`status.${it.status}`)}</b>}
            highlight={isSelected(it.key)} dim={!!on && !on.has(o.id)} onOpen={() => openItem(it.key)}
            body={<span className="mt-auto flex items-center gap-1.5 text-[12.5px] text-t2">{owner && <PersonAvatar initials={owner.initials} color={owner.color} size={18} />}{t("map.krsN", { n: k })}</span>} />
        );
      })}
    </MapCanvas>
  );
}

/**
 * Map › Risks (prototype vMRisk): initiatives and tasks with links (and a few overdue tasks) by date on a six-month axis,
 * the Today line, and blocks / depends-on connectors labelled with their state.
 */
export function MapRisks({ d }: { d: MapData }) {
  const t = useT();
  const items = useMapItems(d);
  const { open: openItem, isSelected } = useItem();
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({});
  const key = (x: { type: string; id: string } | undefined) => (x ? `${x.type}:${x.id}` : "");
  const deps = d.deps.filter((x) => x.from && x.to);
  const keys = new Set<string>();
  deps.forEach((x) => { keys.add(key(x.from)); keys.add(key(x.to)); });
  d.tasks.filter((x) => x.status !== "done" && x.due && x.due < d.today && x.initiativeId).slice(0, 3).forEach((x) => keys.add(`task:${x.id}`));
  const its = [...keys].map((k) => items.get(k)).filter((it): it is MapItem => !!it && (it.type === "initiative" || it.type === "task") && matches(q, it.name) && passStatus(f.st, it.status));
  const PX = 1180, CW = 190, CH = 84;
  const L = riskLayout(its.map((it) => ({ key: it.key, start: it.start ?? (it.type === "task" ? taskStart(it.due, d.today) : d.today) })), d.today, { width: PX, card: CW, rowH: 104, top: 56 });
  const H = Math.max(420, 56 + L.rows * 104 + 40);
  const shownDeps = deps.filter((x) => L.pos[key(x.from)] && L.pos[key(x.to)]);
  const edges: MapEdge[] = shownDeps.map((x) => {
    const a = L.pos[key(x.from)]!, b = L.pos[key(x.to)]!;
    return { id: x.id, x1: a.x + CW, y1: a.y + CH / 2, x2: b.x, y2: b.y + CH / 2, dashed: true, tone: x.status === "resolved" ? undefined : "off", label: `${t(`dep.${x.status}`).toLowerCase()} · ${t(`dep.${x.kind}`)}` };
  });
  const date = (x: string | null) => (x ? new Date(x).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "");
  const monthW = PX / L.axis.months.length;
  return (
    <MapCanvas mapKey="map-risks" width={PX} height={H} label={t("map.title.risks")}
      bar={<MapBar id="map-risks" placeholder={t("map.searchDeps")} q={q} onQ={setQ} values={f} onValues={setF} newObjective={false}
        count={t("map.depsCount", { b: deps.filter((x) => x.kind === "blocks").length, r: deps.filter((x) => x.status === "broken").length, n: deps.filter((x) => x.kind === "depends_on").length })} />}>
      {L.axis.months.map((m, i) => (
        <div key={m.start} className="absolute top-0 border-l border-bd-2" style={{ left: i * monthW, width: monthW, height: H }}>
          <span className="kicker absolute left-2 top-2">{new Date(m.start).toLocaleDateString("en-GB", { month: "short" })}{i === 0 || m.month === 0 ? ` ${m.year}` : ""}</span>
        </div>
      ))}
      <div data-testid="map-today" className="absolute top-0 w-0.5" style={{ left: L.today, height: H - 20, background: "var(--st-off-dot)" }}><span className="absolute left-1.5 top-6 text-[11.5px] font-semibold" style={{ color: "var(--st-off-tx)" }}>{t("map.today")}</span></div>
      <MapEdges edges={edges} width={PX} height={H} />
      {its.map((it) => {
        const p = L.pos[it.key]!, owner = it.ownerId ? d.plan.people[it.ownerId] : null;
        const k = ({ on_track: "on", at_risk: "risk", off_track: "off", completed: "done", not_started: "ns" } as const)[it.status];
        return (
          <MapNode key={it.key} x={p.x} y={p.y} w={CW} h={CH} status={it.status} kicker={t(`plan.type.${it.type}`)} title={it.name} label={it.name} dataKey={it.key}
            kickerRight={<b className="text-[11px] uppercase" style={{ color: `var(--st-${k}-tx)` }}>{t(`status.${it.status}`)}</b>}
            highlight={isSelected(it.key)} onOpen={() => openItem(it.key)}
            body={<span className="flex items-center gap-1.5 text-[12.5px] text-t2">{owner && <PersonAvatar initials={owner.initials} color={owner.color} size={18} />}{it.type === "initiative" ? t("map.iniMeta", { p: it.progress ?? 0, date: date(it.due) }) : t("map.dueOn", { date: date(it.due) })}</span>} />
        );
      })}
    </MapCanvas>
  );
}
