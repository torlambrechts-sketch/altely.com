// Company map (F7, AC31–38): a tree laid out in levels — company, priorities, company objectives, (key results), teams.
export const CARD = { w: 240, h: 96, gapX: 24, gapY: 64, krH: 56 };
export const ZOOM = { min: 0.25, max: 2 } as const;

export type MapObjective = { id: string; pillarId: string | null; krIds: string[]; teams: string[] };
export type MapLayers = { krs: boolean; teams: boolean; gapsOnly: boolean };
export type Placed = { id: string; kind: "company" | "pillar" | "objective" | "kr" | "team" | "gap"; x: number; y: number; w: number; h: number; parent: string | null };

/** Place every card. Each objective takes as many columns as it has team cards (at least one); a priority spans its objectives, the company spans all. */
export function mapLayout(pillars: { id: string }[], objectives: MapObjective[], layers: MapLayers): Placed[] {
  const objs = layers.gapsOnly ? objectives.filter((o) => !o.teams.length) : objectives;
  const groups = [...pillars.map((p) => ({ id: p.id, objs: objs.filter((o) => o.pillarId === p.id) })), { id: "none", objs: objs.filter((o) => !o.pillarId || !pillars.some((p) => p.id === o.pillarId)) }].filter((g) => g.objs.length);
  const colW = CARD.w + CARD.gapX;
  const cols = (o: MapObjective) => (layers.teams ? Math.max(1, o.teams.length) : 1);
  const yPillar = CARD.h + CARD.gapY, yObj = yPillar + CARD.h + CARD.gapY;
  const krRows = layers.krs ? Math.max(0, ...objs.map((o) => o.krIds.length)) : 0;
  const yTeam = yObj + CARD.h + CARD.gapY + (krRows ? krRows * (CARD.krH + 8) + CARD.gapY / 2 : 0);
  const out: Placed[] = [];
  let x = 0;
  for (const g of groups) {
    const start = x;
    for (const o of g.objs) {
      const w = cols(o) * colW - CARD.gapX;
      out.push({ id: o.id, kind: "objective", x: x + (w - CARD.w) / 2, y: yObj, w: CARD.w, h: CARD.h, parent: g.id });
      if (layers.krs) o.krIds.forEach((k, i) => out.push({ id: `kr:${k}`, kind: "kr", x: x + (w - CARD.w) / 2, y: yObj + CARD.h + CARD.gapY / 2 + i * (CARD.krH + 8), w: CARD.w, h: CARD.krH, parent: o.id }));
      if (layers.teams) (o.teams.length ? o.teams : [`gap:${o.id}`]).forEach((t, i) => out.push({ id: o.teams.length ? `team:${o.id}:${t}` : t, kind: o.teams.length ? "team" : "gap", x: x + i * colW, y: yTeam, w: CARD.w, h: CARD.h, parent: o.id }));
      x += w + CARD.gapX;
    }
    const w = x - CARD.gapX - start;
    out.push({ id: g.id, kind: "pillar", x: start + (w - CARD.w) / 2, y: yPillar, w: CARD.w, h: CARD.h, parent: "company" });
  }
  const total = Math.max(x - CARD.gapX, CARD.w);
  out.push({ id: "company", kind: "company", x: (total - CARD.w) / 2, y: 0, w: CARD.w, h: CARD.h, parent: null });
  return out;
}

/** Zoom by a factor around a point (in viewport pixels), kept within 25–200%; the point under the cursor stays put. */
export function zoomAt(v: { scale: number; x: number; y: number }, factor: number, px: number, py: number) {
  const scale = Math.min(ZOOM.max, Math.max(ZOOM.min, Math.round(v.scale * factor * 100) / 100));
  const k = scale / v.scale;
  return { scale, x: px - (px - v.x) * k, y: py - (py - v.y) * k };
}

/** The view that fits all cards in a viewport, with a margin. */
export function fitView(nodes: { x: number; y: number; w: number; h: number }[], vw: number, vh: number, margin = 32) {
  if (!nodes.length) return { scale: 1, x: 0, y: 0 };
  const minX = Math.min(...nodes.map((n) => n.x)), minY = Math.min(...nodes.map((n) => n.y));
  const maxX = Math.max(...nodes.map((n) => n.x + n.w)), maxY = Math.max(...nodes.map((n) => n.y + n.h));
  const scale = Math.min(ZOOM.max, Math.max(ZOOM.min, Math.min((vw - 2 * margin) / (maxX - minX), (vh - 2 * margin) / (maxY - minY))));
  return { scale, x: (vw - (maxX - minX) * scale) / 2 - minX * scale, y: margin - minY * scale };
}

/** "10 of 14 company key results have no team": key results no team objective supports. */
export const gapCount = (objectives: { krIds: string[] }[], supported: Set<string>) => {
  const all = objectives.flatMap((o) => o.krIds);
  return { none: all.filter((k) => !supported.has(k)).length, all: all.length };
};

/** Org chart (Alignment › Chart): a plain top-down tree. Leaves sit side by side; each parent is centred over its children. */
export function treeLayout(items: { id: string; parentId: string | null }[]): Placed[] {
  const ids = new Set(items.map((i) => i.id));
  const kids = (id: string | null) => items.filter((i) => (i.parentId && ids.has(i.parentId) ? i.parentId : null) === id);
  const out: Placed[] = [];
  let x = 0;
  const place = (id: string, parent: string | null, depth: number): number => {
    const cs = kids(id);
    let cx: number;
    if (!cs.length) { cx = x; x += CARD.w + CARD.gapX; }
    else { const xs = cs.map((c) => place(c.id, id, depth + 1)); cx = (xs[0]! + xs[xs.length - 1]!) / 2; }
    out.push({ id, kind: "team", x: cx, y: depth * (CARD.h + CARD.gapY), w: CARD.w, h: CARD.h, parent });
    return cx;
  };
  for (const r of kids(null)) place(r.id, null, 0);
  return out;
}
