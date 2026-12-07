"use client";
import { MapCanvas, MapNode, MapEdges, useMapPref, type MapEdge } from "../map/MapCanvas";
import { useT } from "../Strings";
import { useItem } from "../drawer/useItem";
import { layoutTree } from "@/lib/domain/mapLayout";
import { initiativeTone, taskTone } from "@/lib/domain/progress";
import type { Status, TaskStatus } from "@/lib/domain/enums";
import type { PlanVM } from "./types";
import { cn } from "../cn";

type Kind = "pillar" | "objective" | "initiative" | "task";
type Node = { id: string; key: string; parentId: string | null; kind: Kind; name: string; ownerId: string | null; status: Status; progress: number | null; sub: string };
export const DRAG_KINDS = ["pillar", "objective", "initiative", "task"] as const;
const CHILD: Partial<Record<Kind, Kind>> = { pillar: "objective", objective: "initiative", initiative: "task" };
const TONE: Record<Status, string> = { on_track: "on", at_risk: "risk", off_track: "off", completed: "done", not_started: "ns" };

/** Plan › Map (prototype plMap): pillar → objective → initiative (→ task) cards left to right, key results inside the objective card. Selecting a card dims the unrelated ones and opens it in the drawer; drop a "drag to add" chip on a card to add a child. */
export function PlanMap({ plan, visible, showKrs, showTasks, canEdit, onAdd }: {
  plan: PlanVM; visible: Set<string>; showKrs: boolean; showTasks: boolean; canEdit: boolean;
  onAdd: (kind: Kind, parentKey: string | null) => void;
}) {
  const t = useT();
  const { selected, open, isSelected } = useItem();
  const P = plan.progress;
  // Pillars after the second start folded, as in the prototype.
  const [shut, setShut] = useMapPref<Record<string, boolean>>("plan-map", "open", Object.fromEntries(plan.pillars.slice(2).map((p) => [p.id, true])));
  const nodes: Node[] = [];
  for (const p of [...plan.pillars].sort((a, b) => a.sort - b.sort)) {
    // Company objectives only; department objectives are on Map › Plans and the Strategy tree (prototype plNodes).
    const objs = plan.objectives.filter((o) => o.pillarId === p.id && !o.unitId && visible.has(o.id));
    nodes.push({ id: p.id, key: `pillar:${p.id}`, parentId: null, kind: "pillar", name: p.name, ownerId: p.ownerId, status: P.pillar[p.id]!.status, progress: P.pillar[p.id]!.progress, sub: t("plan.map.objectivesN", { n: objs.length }) });
    for (const o of objs) {
      const inis = plan.initiatives.filter((i) => i.objectiveId === o.id);
      nodes.push({ id: o.id, key: `objective:${o.id}`, parentId: p.id, kind: "objective", name: o.name, ownerId: o.ownerId, status: P.obj[o.id]!.status, progress: P.obj[o.id]!.progress, sub: t("plan.map.initiativesN", { n: inis.length }) });
      for (const i of inis) {
        nodes.push({ id: i.id, key: `initiative:${i.id}`, parentId: o.id, kind: "initiative", name: i.name, ownerId: i.ownerId, status: initiativeTone(i.status), progress: i.progress, sub: i.due ?? "" });
        if (showTasks) for (const x of plan.tasks.filter((x) => x.initiativeId === i.id))
          nodes.push({ id: x.id, key: `task:${x.id}`, parentId: i.id, kind: "task", name: x.name, ownerId: x.ownerId, status: taskTone(x.status as TaskStatus), progress: null, sub: x.due ?? "" });
      }
    }
  }
  const W = 230, H = showKrs ? 172 : 128;
  const isOpen = (id: string) => !shut[id];
  const { pos, width, height } = layoutTree(nodes, isOpen, { w: W, h: H, gx: 56, gy: 18 });
  const shown = nodes.filter((n) => pos[n.id]);
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  // The selected card's own line (ancestors and descendants) stays bright.
  const sel = nodes.find((n) => n.key === selected);
  const related = new Set<string>();
  if (sel) { for (let x: Node | undefined = sel; x; x = x.parentId ? byId[x.parentId] : undefined) related.add(x.id); const down = (id: string) => nodes.filter((n) => n.parentId === id).forEach((c) => { related.add(c.id); down(c.id); }); down(sel.id); }
  const edges: MapEdge[] = shown.filter((n) => n.parentId && pos[n.parentId]).map((n) => ({ id: n.id, x1: pos[n.parentId!]!.x + W, y1: pos[n.parentId!]!.y + H / 2, x2: pos[n.id]!.x, y2: pos[n.id]!.y + H / 2, elbow: true }));
  const person = (id: string) => ({ id, ...plan.people[id]! });
  const krBody = (n: Node) => n.kind === "objective" && showKrs ? (
    <span className="flex flex-col gap-1 border-t border-bd-2 pt-1.5">
      {plan.keyResults.filter((k) => k.objectiveId === n.id).slice(0, 3).map((k) => { const p = P.kr[k.id] ?? 0; return (
        <span key={k.id} className="grid grid-cols-[minmax(0,1fr)_auto_34px] items-center gap-1.5 text-[11.5px]">
          <span className="truncate text-t2">{k.name}</span><b className="text-navy">{k.current}{k.unitLabel === "%" ? "%" : ""} / {k.target}</b>
          <span className="h-1 rounded-full bg-[var(--track)]"><i className="block h-full rounded-full" style={{ width: `${p}%`, background: `var(--st-${TONE[k.status]}-dot)` }} /></span>
        </span>); })}
    </span>) : undefined;
  return (
    <MapCanvas mapKey="plan-map" width={width} height={height} label={t("plan.view.map")}
      onExpandAll={() => setShut({})} onCollapseAll={() => setShut(Object.fromEntries(plan.pillars.map((p) => [p.id, true])))}>
      <MapEdges edges={edges} width={width} height={height} />
      {shown.map((n) => {
        const kids = nodes.some((m) => m.parentId === n.id);
        const child = CHILD[n.kind];
        return (
          <MapNode key={n.key} x={pos[n.id]!.x} y={pos[n.id]!.y} w={W} h={H} status={n.status} title={n.name} kicker={t(`plan.type.${n.kind}`)} sub={n.sub}
            progress={n.progress ?? undefined} ownerId={n.ownerId} people={n.ownerId && plan.people[n.ownerId] ? [person(n.ownerId)] : []}
            chips={[{ text: t(n.kind === "initiative" || n.kind === "task" ? `${n.kind === "task" ? "taskStatus" : "iniStatus"}.${n.kind === "task" ? plan.tasks.find((x) => x.id === n.id)?.status : plan.initiatives.find((i) => i.id === n.id)?.status}` : `status.${n.status}`), tone: n.status }]}
            body={krBody(n)} label={`${t(`plan.type.${n.kind}`)} ${n.name}`}
            onOpen={() => open(n.key)} highlight={isSelected(n.key)} dim={!!sel && !related.has(n.id)}
            onDropKind={canEdit ? (k) => { if (k === child) onAdd(child, n.key); } : undefined} dropHint={child && canEdit ? t("plan.map.dropHint", { kind: t(`plan.type.${child}`) }) : undefined}
            onToggle={kids ? () => setShut({ ...shut, [n.id]: isOpen(n.id) }) : undefined} open={isOpen(n.id)} toggleLabel={t(isOpen(n.id) ? "map.collapse" : "map.expand", { name: n.name })} />
        );
      })}
      {canEdit && sel?.kind === "objective" && pos[sel.id] && (
        <button type="button" data-testid="map-add-ini" onClick={() => onAdd("initiative", sel.key)} className={cn("absolute rounded-full border border-dashed border-navy bg-white px-2.5 py-0.5 text-[12px] font-semibold text-navy hover:bg-sel")}
          style={{ left: pos[sel.id]!.x + W / 2 - 46, top: pos[sel.id]!.y + H + 4 }}>{t("plan.map.addIni")}</button>
      )}
    </MapCanvas>
  );
}

/** "Drag to add" chips above the map: drag one onto a card (a pillar onto the canvas) to add a child there. */
export function DragToAdd({ onPillar }: { onPillar: () => void }) {
  const t = useT();
  return (
    <div className="flex items-center gap-2 py-2 text-[13px] text-t2" data-testid="drag-to-add">
      <span>{t("plan.map.dragToAdd")}</span>
      {DRAG_KINDS.map((k) => (
        <button key={k} type="button" draggable onDragStart={(e) => { e.dataTransfer.setData("text/x-betelos-kind", k); e.dataTransfer.effectAllowed = "copy"; }}
          onClick={k === "pillar" ? onPillar : undefined} title={t("plan.map.dragHint", { kind: t(`plan.type.${k}`) })}
          className="cursor-grab rounded-btn border border-dashed border-navy px-2.5 py-1 text-[13px] font-semibold text-navy hover:bg-sel">+ {t(`plan.type.${k}`)}</button>
      ))}
    </div>
  );
}
