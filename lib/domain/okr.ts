// OKR rules: progress, confidence, health, rollups and what is due. Pure functions over plain rows.
import type { CheckinStatus, KrFormat, KrDirection, Cadence } from "./enums";
import { UI } from "@/lib/strings";

export type Kr = {
  id: string; objectiveId: string; unitId: string; title: string; ownerId: string | null; contributorIds: string[];
  format: KrFormat; startValue: number; target: number;
  /** Default: increase (or decrease when the target is below the start). */ direction?: KrDirection;
  /** 1–3, default 1. */ weight?: number;
  /** Check-in rhythm; default weekly. Due date: null = the period end. */ cadence?: Cadence; dueOn?: string | null;
};
export type CheckIn = { id: string; keyResultId: string; authorId: string | null; week: string; value: number; status: CheckinStatus; note: string; createdAt: Date; confidence?: number | null; skipped?: boolean };
export type Health = { on: number; risk: number; off: number; none: number; total: number };

const DAY = 86_400_000;

/** The Monday (UTC) of the week a date falls in, as YYYY-MM-DD. */
export function weekOf(d: Date): string {
  const day = (d.getUTCDay() + 6) % 7; // Monday = 0
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - day * DAY).toISOString().slice(0, 10);
}
export const addWeeks = (week: string, n: number) => new Date(Date.parse(`${week}T00:00:00Z`) + n * 7 * DAY).toISOString().slice(0, 10);
/** The last `n` weeks ending with `week`, oldest first. */
export const lastWeeks = (week: string, n: number) => Array.from({ length: n }, (_, i) => addWeeks(week, i - n + 1));
/** ISO week number (1–53) of a week's Monday. */
export function isoWeek(week: string): number {
  const d = new Date(`${week}T00:00:00Z`);
  const thu = new Date(d.getTime() + 3 * DAY);
  const jan1 = Date.UTC(thu.getUTCFullYear(), 0, 1);
  return Math.floor((thu.getTime() - jan1) / DAY / 7) + 1;
}

const clamp = (n: number) => Math.max(0, Math.min(100, n));
/** Progress from start to target, 0–100. Works for targets below the start (e.g. response time down). */
export function progress(kr: Pick<Kr, "startValue" | "target" | "direction">, value: number): number {
  // Stay above / below a threshold: 100 while on the right side, else 0.
  if (kr.direction === "above") return value >= kr.target ? 100 : 0;
  if (kr.direction === "below") return value <= kr.target ? 100 : 0;
  // A range: 100 inside the band from the start value (low) to the target (high), else 0.
  if (kr.direction === "between") return value >= kr.startValue && value <= kr.target ? 100 : 0;
  if (kr.target === kr.startValue) return value === kr.target ? 100 : 0;
  return Math.round(clamp(((value - kr.startValue) / (kr.target - kr.startValue)) * 100));
}

/** Net confidence: (on track − off track) / all × 100, −100 to 100; null when nothing has a status. */
export function confidence(statuses: (CheckinStatus | null)[]): number | null {
  const s = statuses.filter((x): x is CheckinStatus => !!x);
  if (!s.length) return null;
  return Math.round(((s.filter((x) => x === "on_track").length - s.filter((x) => x === "off_track").length) / s.length) * 100);
}

/** Check-ins of one key result up to and including `week`, newest first. */
export function history(krId: string, checkIns: CheckIn[], week: string): CheckIn[] {
  return checkIns.filter((c) => c.keyResultId === krId && c.week <= week).sort((a, b) => (a.week === b.week ? b.createdAt.getTime() - a.createdAt.getTime() : a.week < b.week ? 1 : -1));
}
export const latest = (krId: string, checkIns: CheckIn[], week: string): CheckIn | null => history(krId, checkIns, week)[0] ?? null;

/** Status, value and progress of a key result as of a week. */
export function krState(kr: Kr, checkIns: CheckIn[], week: string) {
  const last = latest(kr.id, checkIns, week);
  const value = last?.value ?? kr.startValue;
  return { status: last?.status ?? null, value, progress: progress(kr, value), lastCheckIn: last, checkedInThisWeek: last?.week === week };
}

/**
 * AC7: a key result that has fallen far behind expected turns Off track without waiting for a new check-in.
 * Callers pass `fresh` for a check-in from this week. A key result with no check-in, or only an older, non-overridden one, is moved,
 * and only towards Off track (gap below −25 points); finished key results stay as they are. Not started stays for the first weeks,
 * when the expected progress is still too low for any key result to be that far behind.
 */
export function liveStatus(o: { stored: CheckinStatus | null; progress: number; expected: number | null; fresh: boolean; overridden: boolean }, th: { off?: number } = {}): CheckinStatus | null {
  if (o.fresh || o.overridden || o.expected == null || o.progress >= 100) return o.stored;
  return o.progress - o.expected < -(th.off ?? 25) ? "off_track" : o.stored;
}

export function health(krs: Kr[], checkIns: CheckIn[], week: string): Health {
  const h: Health = { on: 0, risk: 0, off: 0, none: 0, total: krs.length };
  for (const k of krs) {
    const s = krState(k, checkIns, week).status;
    if (s === "on_track") h.on++; else if (s === "at_risk") h.risk++; else if (s === "off_track") h.off++; else h.none++;
  }
  return h;
}

export const confidenceOf = (krs: Kr[], checkIns: CheckIn[], week: string) => confidence(krs.map((k) => krState(k, checkIns, week).status));
/** Weighted average progress: Σ(weight × progress) ÷ Σ weight. */
export const avgProgress = (krs: Kr[], checkIns: CheckIn[], week: string) => {
  const w = krs.reduce((s, k) => s + (k.weight ?? 1), 0);
  return w ? Math.round(krs.reduce((s, k) => s + (k.weight ?? 1) * krState(k, checkIns, week).progress, 0) / w) : 0;
};

/** Confidence for each of the given weeks. */
export const confidenceSeries = (krs: Kr[], checkIns: CheckIn[], weeks: string[]) => weeks.map((w) => ({ week: w, value: confidenceOf(krs, checkIns, w) }));

/** Key results a person owns that have no check-in yet this week. */
export const dueFor = (personId: string, krs: Kr[], checkIns: CheckIn[], week: string) =>
  krs.filter((k) => k.ownerId === personId && cadenceDue(k.cadence, checkIns.filter((c) => c.keyResultId === k.id && c.week <= week).map((c) => c.week).sort().pop() ?? null, week));

const CADENCE_WEEKS = { weekly: 1, biweekly: 2, monthly: 4 } as const;
/** Is a check-in due this week? Weekly: none yet this week. Every two weeks / monthly: none in the last 2 / 4 weeks. */
export function cadenceDue(cadence: Cadence | undefined, lastWeek: string | null, week: string): boolean {
  if (!lastWeek) return true;
  return lastWeek <= addWeeks(week, -CADENCE_WEEKS[cadence ?? "weekly"]);
}

/** The key result whose progress moved most this week (compared with its previous check-in). */
export function biggestMove(krs: Kr[], checkIns: CheckIn[], week: string): { kr: Kr; delta: number } | null {
  let best: { kr: Kr; delta: number } | null = null;
  for (const k of krs) {
    const [now, before] = history(k.id, checkIns, week);
    if (!now || now.week !== week) continue;
    const delta = progress(k, now.value) - progress(k, before?.value ?? k.startValue);
    if (!best || Math.abs(delta) > Math.abs(best.delta)) best = { kr: k, delta };
  }
  return best;
}

const RANK: Record<string, number> = { off_track: 0, at_risk: 1, null: 2, on_track: 3 };
/** The key result that most needs a look: worst status first, then least progress. */
export function worst(krs: Kr[], checkIns: CheckIn[], week: string): Kr | null {
  const scored = krs.map((k) => ({ k, s: krState(k, checkIns, week) }));
  scored.sort((a, b) => RANK[String(a.s.status)]! - RANK[String(b.s.status)]! || a.s.progress - b.s.progress);
  return scored[0]?.k ?? null;
}

/** A number in a key result's format: 3 · €1.2m · €450k · 46% · 38 min. */
export function formatValue(n: number, format: KrFormat): string {
  const r = (x: number) => (Math.round(x * 10) / 10).toString();
  if (format === "currency") return Math.abs(n) >= 1_000_000 ? `€${r(n / 1_000_000)}m` : Math.abs(n) >= 1000 ? `€${r(n / 1000)}k` : `€${r(n)}`;
  if (format === "percent") return `${r(n)}%`;
  if (format === "minutes") return `${r(n)} min`;
  if (format === "milestone") return UI[n >= 1 ? "okr.milestone.done" : "okr.milestone.notDone"] ?? "";
  return r(n);
}

export type Tone = "on" | "risk" | "off" | "ns";
/** Colour of a confidence score: 40 or more on track, 0–39 at risk, below 0 off track, none not started. */
export const confidenceTone = (v: number | null): Tone => (v === null ? "ns" : v >= 40 ? "on" : v >= 0 ? "risk" : "off");
/** Status key for colour tokens (--st-<key>-*). */
export const statusTone = (s: CheckinStatus | null): Tone => (s === "on_track" ? "on" : s === "at_risk" ? "risk" : s === "off_track" ? "off" : "ns");

/** Kanban columns for key results, in reading order: not yet checked in, then on track → off track. */
export const BOARD_COLUMNS = [
  { value: "none", tone: "ns" },
  { value: "on_track", tone: "on" },
  { value: "at_risk", tone: "risk" },
  { value: "off_track", tone: "off" },
] as const;
export const boardColumn = (status: CheckinStatus | null): (typeof BOARD_COLUMNS)[number]["value"] => status ?? "none";

/** Confidence band of a 1–10 score: High 8–10, Medium 5–7, Low 1–4. */
export const confidenceBand = (n: number | null | undefined): "high" | "medium" | "low" | null =>
  n == null ? null : n >= 8 ? "high" : n >= 5 ? "medium" : "low";

/** The two latest check-ins with a confidence, newest first. */
const withConfidence = (krId: string, checkIns: CheckIn[], week: string) => history(krId, checkIns, week).filter((c) => c.confidence != null);

/** "Confidence drop": the latest confidence is 3 or more points below the one before (F7). */
export function confidenceDrop(krId: string, checkIns: CheckIn[], week: string): boolean {
  const [now, before] = withConfidence(krId, checkIns, week);
  return !!now && !!before && now.week === week && before.confidence! - now.confidence! >= 3;
}


/** Expected progress (0–100) at the end of week `n` of a period of `weeks` weeks: a straight line (F7). */
export const expectedPct = (n: number, weeks: number) => Math.round(Math.max(0, Math.min(1, n / Math.max(1, weeks))) * 100);

/**
 * Calculated status (F7): gap = progress − expected. On track when gap ≥ −10, at risk when −25 ≤ gap < −10, off track below −25.
 * Low confidence (4 or less) makes an on-track key result at risk (design.md). A met target is on track (shown as Done).
 */
export function calcStatus(o: { progress: number; expected: number; confidence?: number | null }, th: { risk?: number; off?: number } = {}): CheckinStatus {
  if (o.progress >= 100) return "on_track";
  const gap = o.progress - o.expected;
  if (gap < -(th.off ?? 25)) return "off_track";
  if (gap < -(th.risk ?? 10)) return "at_risk";
  return o.confidence != null && o.confidence <= 4 ? "at_risk" : "on_track";
}

/** Average of each key result's latest confidence (1–10) up to a week, one decimal; null when none has one (P1 overview). */
export function avgConfidence(krs: Kr[], checkIns: CheckIn[], week: string): number | null {
  const vals = krs.map((k) => history(k.id, checkIns, week).find((c) => c.confidence != null)?.confidence ?? null).filter((v): v is number => v != null);
  return vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null;
}

/**
 * P7 summary line for an objective, from its key result rows (F7): progress is the weighted average (Σ w·p ÷ Σ w), the tone is
 * the worst status among its key results (each already uses the org's thresholds), plus average expected and confidence (1–10).
 */
export function objectiveSummary(krs: { progress: number; status?: CheckinStatus | null; weight?: number; expectedPct?: number; confidence?: number | null }[]): { progress: number; expected: number | null; tone: Tone; confidence: number | null } {
  if (!krs.length) return { progress: 0, expected: null, tone: "ns", confidence: null };
  const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);
  const w = krs.reduce((s, k) => s + (k.weight ?? 1), 0);
  const progress = w ? Math.round(krs.reduce((s, k) => s + (k.weight ?? 1) * k.progress, 0) / w) : 0;
  const ex = avg(krs.flatMap((k) => (k.expectedPct == null ? [] : [k.expectedPct])));
  const expected = ex == null ? null : Math.round(ex);
  const ss = krs.map((k) => k.status);
  const tone: Tone = ss.includes("off_track") ? "off" : ss.includes("at_risk") ? "risk" : ss.includes("on_track") ? "on" : "ns";
  return { progress, expected, tone, confidence: avg(krs.flatMap((k) => (k.confidence == null ? [] : [k.confidence]))) };
}

/** F2 hand-over: the new owner must be someone else, and the note says what they take over (3–280 characters). Returns a strings key or null. */
export function handOverError(o: { ownerId: string | null; toId: string; note: string }): string | null {
  if (!o.toId || o.toId === o.ownerId) return "handover.err.same";
  const n = o.note.trim().length;
  return n < 3 || n > 280 ? "handover.err.note" : null;
}

/**
 * F2: an objective's owner must be a member of the owning unit: a member or lead of it or of a unit under it.
 * Anyone in the organisation may own a company (top-level) objective; no owner is always allowed.
 */
export function ownerInUnit(ownerId: string | null, unitId: string, units: { id: string; parentId: string | null; leadId?: string | null }[], members: { unitId: string; personId: string }[]): boolean {
  if (!ownerId) return true;
  const unit = units.find((u) => u.id === unitId);
  if (!unit || !unit.parentId) return true;
  const under = new Set([unitId]);
  for (let grew = true; grew;) { grew = false; for (const u of units) if (u.parentId && under.has(u.parentId) && !under.has(u.id)) { under.add(u.id); grew = true; } }
  return units.some((u) => under.has(u.id) && u.leadId === ownerId) || members.some((m) => under.has(m.unitId) && m.personId === ownerId);
}

/** F2: the Kanban's columns: Status (key result cards) or Team / Owner (objective cards). */
export const KANBAN_BY = ["status", "team", "owner"] as const;
export type KanbanBy = (typeof KANBAN_BY)[number];
export const kanbanBy = (v: string | null | undefined): KanbanBy => (KANBAN_BY as readonly string[]).includes(v ?? "") ? (v as KanbanBy) : "status";

/** F2: one column per team or owner that has objectives, by name; objectives without an owner go to "none" (last). */
export function objectiveColumns(objs: { unitId?: string; unitName?: string; owner: { id: string; name: string } | null }[], by: "team" | "owner"): { value: string; label: string }[] {
  const m = new Map<string, string>();
  for (const o of objs) {
    if (by === "team") { if (o.unitId) m.set(o.unitId, o.unitName ?? ""); }
    else m.set(o.owner?.id ?? "none", o.owner?.name ?? "");
  }
  return [...m].filter(([v]) => v !== "none").sort((a, b) => a[1].localeCompare(b[1])).map(([value, label]) => ({ value, label }))
    .concat(m.has("none") ? [{ value: "none", label: "" }] : []);
}
