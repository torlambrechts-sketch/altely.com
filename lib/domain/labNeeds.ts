// Lab › Planner "Needs you now": what is waiting on someone, grouped by the person who has to act. Pure functions.
import { addDays } from "./lab";

export const NEED_KINDS = ["overdue", "decision", "no_owner", "checkin", "due_today"] as const;
export type NeedKind = (typeof NEED_KINDS)[number];
/** How much an item blocks others (people with the most blocking items come first). */
const WEIGHT: Record<NeedKind, number> = { overdue: 3, decision: 3, no_owner: 2, checkin: 1, due_today: 1 };

export type NeedItem = {
  kind: NeedKind; key: string; target: { type: "task" | "key_result" | "link"; id: string };
  personId: string | null; unitId: string | null; name: string; context: string;
  /** A date to show (due date) or an age in days (since the last check-in). */
  date: string | null; days: number | null;
};
export type NeedGroup = { personId: string | null; items: NeedItem[]; weight: number };

export type NeedsInput = {
  today: string;
  units: { id: string; name: string; parentId: string | null }[];
  objectives: { id: string; name: string; unitId: string | null; ownerId?: string | null }[];
  krs: { id: string; objectiveId: string; name: string; ownerId: string | null; status: string; current: number; target: number; unitLabel: string; last: { at: string } | null }[];
  initiatives: { id: string; objectiveId: string; name: string }[];
  tasks: { id: string; initiativeId: string; name: string; ownerId: string | null; status: string; due: string | null }[];
  links: { id: string; fromId: string; toId: string; kind: string; note: string; reviewOn: string | null }[];
};

const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
/** A key result at risk or off track needs a check-in when its last one is this many days old (or it has none). */
export const CHECKIN_DAYS = 14;

export function needsYou(d: NeedsInput): NeedItem[] {
  const obj = (id: string) => d.objectives.find((o) => o.id === id);
  const ini = (id: string) => d.initiatives.find((i) => i.id === id);
  const unitName = (u: string | null) => d.units.find((x) => x.id === u)?.name ?? "";
  const out: NeedItem[] = [];
  for (const t of d.tasks) {
    if (t.status === "done") continue;
    const i = ini(t.initiativeId);
    const unitId = i ? obj(i.objectiveId)?.unitId ?? null : null;
    const base = { target: { type: "task" as const, id: t.id }, unitId, name: t.name, context: i?.name ?? "", date: t.due, days: null };
    if (t.due && t.due < d.today) out.push({ ...base, kind: "overdue", key: `overdue:${t.id}`, personId: t.ownerId });
    else if (!t.ownerId) out.push({ ...base, kind: "no_owner", key: `no_owner:${t.id}`, personId: null });
    else if (t.due === d.today) out.push({ ...base, kind: "due_today", key: `due_today:${t.id}`, personId: t.ownerId });
  }
  for (const k of d.krs) {
    // Only key results in trouble (at risk or off track) ask for a check-in.
    if ((k.status !== "at_risk" && k.status !== "off_track") || !k.ownerId) continue;
    const age = k.last ? daysBetween(k.last.at, d.today) : null;
    if (age !== null && age < CHECKIN_DAYS) continue;
    out.push({ kind: "checkin", key: `checkin:${k.id}`, target: { type: "key_result", id: k.id }, personId: k.ownerId, unitId: obj(k.objectiveId)?.unitId ?? null,
      name: k.name, context: `${k.current} / ${k.target}${k.unitLabel}`, date: null, days: age });
  }
  for (const l of d.links) {
    if (l.kind !== "depends_on" && l.kind !== "needs_input") continue;
    if (l.reviewOn && l.reviewOn >= d.today) continue;
    const to = obj(l.toId), from = obj(l.fromId);
    if (!to) continue;
    // The decision sits with the owner of the strategy that is depended on.
    out.push({ kind: "decision", key: `decision:${l.id}`, target: { type: "link", id: l.id }, personId: to.ownerId ?? null, unitId: to.unitId,
      name: l.note || to.name, context: unitName(from?.unitId ?? null), date: l.reviewOn, days: null });
  }
  return out;
}

/** Group by the person who has to act: most blocking first, then most items; Unassigned last. */
export function groupNeeds(items: NeedItem[], ownerOf: (it: NeedItem) => string | null = (it) => it.personId): NeedGroup[] {
  const by = new Map<string | null, NeedItem[]>();
  for (const it of items) { const p = ownerOf(it); by.set(p, [...(by.get(p) ?? []), it]); }
  const order = (k: NeedKind) => NEED_KINDS.indexOf(k);
  return [...by.entries()].map(([personId, xs]) => ({ personId, items: [...xs].sort((a, b) => order(a.kind) - order(b.kind) || (a.date ?? "").localeCompare(b.date ?? "")), weight: xs.reduce((s, x) => s + WEIGHT[x.kind], 0) }))
    .sort((a, b) => (a.personId === null ? 1 : 0) - (b.personId === null ? 1 : 0) || b.weight - a.weight || b.items.length - a.items.length);
}

/** Is a unit the given one or below it? */
export function inUnit(units: NeedsInput["units"], unitId: string | null, of: string): boolean {
  let u = units.find((x) => x.id === unitId);
  for (let i = 0; u && i < 8; i++) { if (u.id === of) return true; u = units.find((x) => x.id === u!.parentId); }
  return false;
}
/** The date an overdue task moves to ("move to next week"). */
export const nextWeek = (today: string) => addDays(today, 7);
