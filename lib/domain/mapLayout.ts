// Map layouts and scores (prototype vMPlans, mScore, mScoreCol, mAligned).
import type { Status } from "./enums";

/** Plan score out of 10 from its key results: on track or completed 10, at risk 5, off track 1.5, others 5. Null with no key results. */
export function planScore(krStatuses: Status[]): number | null {
  if (!krStatuses.length) return null;
  const v: Partial<Record<Status, number>> = { on_track: 10, completed: 10, at_risk: 5, off_track: 1.5 };
  return Math.round((krStatuses.reduce((a, s) => a + (v[s] ?? 5), 0) / krStatuses.length) * 10) / 10;
}
/** Score band: 6.7–10 on track, 3.4–6.6 behind, 0–3.3 at risk. */
export const scoreTone = (s: number | null): Status => (s == null ? "not_started" : s >= 6.7 ? "on_track" : s >= 3.4 ? "at_risk" : "off_track");

export type TreeNode = { id: string; parentId: string | null };
/**
 * Left-to-right tree layout: leaves stack top to bottom, a parent sits at the middle of its children.
 * `open(id) === false` hides that node's children.
 */
export function layoutTree<N extends TreeNode>(nodes: N[], open: (id: string) => boolean, size: { w: number; h: number; gx: number; gy: number; pad?: number }) {
  const pad = size.pad ?? 20;
  // Several roots (e.g. the pillars of a plan) are laid out one under the other.
  const roots = nodes.filter((n) => !n.parentId || !nodes.some((m) => m.id === n.parentId));
  const pos: Record<string, { x: number; y: number; depth: number }> = {};
  if (!roots.length) return { pos, width: 0, height: 0 };
  let row = 0;
  const lay = (n: N, depth: number): number => {
    const kids = open(n.id) ? nodes.filter((m) => m.parentId === n.id) : [];
    if (!kids.length) { pos[n.id] = { x: pad + depth * (size.w + size.gx), y: pad + row * (size.h + size.gy), depth }; row++; return pos[n.id]!.y; }
    const ys = kids.map((k) => lay(k, depth + 1));
    const y = (Math.min(...ys) + Math.max(...ys)) / 2;
    pos[n.id] = { x: pad + depth * (size.w + size.gx), y, depth };
    return y;
  };
  for (const r of roots) lay(r, 0);
  const ps = Object.values(pos);
  return { pos, width: Math.max(...ps.map((p) => p.x)) + size.w + pad * 2, height: Math.max(...ps.map((p) => p.y)) + size.h + pad * 2 };
}

/** The deepest unit a person belongs to (member or lead), or the root when none (prototype mDeepUnit). */
export function deepestUnit(units: { id: string; parentId: string | null; leadId: string | null }[], members: { unitId: string; personId: string }[], personId: string | null) {
  const root = units.find((u) => !u.parentId);
  if (!personId) return root?.id ?? null;
  const depth = (id: string): number => { const u = units.find((x) => x.id === id); return u?.parentId ? 1 + depth(u.parentId) : 0; };
  const mine = units.filter((u) => u.leadId === personId || members.some((m) => m.unitId === u.id && m.personId === personId));
  return mine.sort((a, b) => depth(b.id) - depth(a.id))[0]?.id ?? root?.id ?? null;
}
