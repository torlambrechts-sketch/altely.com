// Strategy health (prototype hFocus, hCheck, krQ/hKr, hDec, hWarn, pulseRes, hRetro, hScores). Rules on the data; thresholds are product defaults.
import type { Status, InitiativeStatus } from "./enums";

export type Limits = { co: number; team: number };
export const DEFAULT_LIMITS: Limits = { co: 5, team: 3 };

const days = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 864e5);
const pctOf = (n: number, of: number) => (of ? Math.round((n / of) * 100) : null);

/** 1 · Focus: few company priorities, few objectives per team, nothing orphaned. */
export function focus(d: { pillars: number; objectives: { unitId: string | null; pillarId: string | null }[]; initiatives: { objectiveId: string | null }[] }, L: Limits) {
  const teams: Record<string, number> = {};
  for (const o of d.objectives) if (o.unitId) teams[o.unitId] = (teams[o.unitId] ?? 0) + 1;
  const over = Object.entries(teams).filter(([, n]) => n > L.team);
  const orph = d.objectives.filter((o) => !o.pillarId).length + d.initiatives.filter((i) => !i.objectiveId).length;
  const orphP = pctOf(orph, d.objectives.length + d.initiatives.length) ?? 0;
  const score = Math.max(0, 100 - (d.pillars > L.co ? (d.pillars - L.co) * 15 : 0) - over.length * 10 - Math.max(0, orphP - 10));
  return { score, teams, over, orphP };
}

/** 2 · Check-in discipline: share of key results checked in this week, by team. */
export function checkDiscipline(krs: { unitId: string | null; ownerId: string | null; checkedIn: boolean }[]) {
  const by: Record<string, { n: number; d: number; owners: Set<string>; missing: Set<string> }> = {};
  for (const k of krs) {
    const u = k.unitId ?? "";
    const x = (by[u] ??= { n: 0, d: 0, owners: new Set(), missing: new Set() });
    x.n++; if (k.checkedIn) x.d++; else if (k.ownerId) x.missing.add(k.ownerId);
    if (k.ownerId) x.owners.add(k.ownerId);
  }
  return { score: pctOf(krs.filter((k) => k.checkedIn).length, krs.length), by, n: krs.length, d: krs.filter((k) => k.checkedIn).length };
}

const ACTIVITY = /^(launch|build|hire|implement|complete|create|run|deliver|set up|start|do|make|roll out|introduce|develop|write)\b/i;
export type KrQ = { id: string; name: string; baseline: number | null; target: number | null; ownerId: string | null; deadline: string | null; kind: "lead" | "lag" | null; leadId: string | null };
export const KR_CHECKS = ["baseline", "target", "owner", "deadline", "outcome", "leadLag"] as const;
/** The six key result checks (prototype krQ): baseline, a target different from it, owner, deadline, outcome wording (not an activity), lead or lag. */
export const krChecks = (k: KrQ): Record<(typeof KR_CHECKS)[number], boolean> => ({
  baseline: k.baseline !== null, target: k.target !== null && k.target !== k.baseline, owner: !!k.ownerId, deadline: !!k.deadline, outcome: !ACTIVITY.test(k.name.trim()), leadLag: k.kind === "lead" || k.kind === "lag",
});
/** 3 · Key result quality: share passing all checks; with lag results, 40 % weight on pairing them with a lead measure. */
export function krQuality(krs: KrQ[], leadExists: (id: string) => boolean) {
  const ok = krs.filter((k) => Object.values(krChecks(k)).every(Boolean)).length;
  const lag = krs.filter((k) => k.kind === "lag"), paired = lag.filter((k) => k.leadId && leadExists(k.leadId)).length;
  const q = pctOf(ok, krs.length), pr = pctOf(paired, lag.length);
  return { score: q === null ? null : Math.round(pr === null ? q : q * 0.6 + pr * 0.4), q, pr, ok, n: krs.length, lag: lag.length, paired };
}

/** 4 · Decision clarity: a named decider and a decide-by date; minus 5 per decision waiting more than 14 days. */
export function decisionClarity(ds: { id: string; title: string; status: string; ownerId: string | null; due: string | null; created: string; decided: string | null }[], solved: { raised: string; solved: string }[], today: string) {
  const stale = ds.filter((x) => x.status === "proposed" && days(x.created, today) > 14);
  const ownP = pctOf(ds.filter((x) => x.ownerId).length, ds.length), dueP = pctOf(ds.filter((x) => x.due).length, ds.length);
  const ct = [...ds.filter((x) => x.decided).map((x) => days(x.created, x.decided!)), ...solved.map((s) => days(s.raised, s.solved))].sort((a, b) => a - b);
  const cycle = ct.length ? ct[Math.floor((ct.length - 1) / 2)]! : null;
  const score = ds.length ? Math.max(0, Math.round(((ownP ?? 0) + (dueP ?? 0)) / 2 - stale.length * 5)) : null;
  return { score, ownP, dueP, cycle, stale, open: ds.filter((x) => x.status === "proposed") };
}

export type Warning = { key: string; sev: "red" | "amber"; kind: string; vars: Record<string, string | number>; item: string | null };
/** 5 · Early warnings: signals before results turn red (prototype hWarn). Red first. */
export function warnings(d: {
  pillars: number; teams: Record<string, number>; unitName: (id: string) => string; person: (id: string | null) => string; L: Limits; today: string;
  krs: { id: string; name: string; ownerId: string | null; status: Status; checkedIn: boolean; history: number[]; current: number; baseline: number; target: number }[];
  kpis: { id: string; name: string; status: Status; value: string; target: string }[];
  initiatives: { id: string; name: string; ownerId: string | null; status: InitiativeStatus; due: string | null }[];
  tasks: { id: string; name: string; ownerId: string | null; done: boolean; due: string | null }[];
  staleDecisions: { id: string; title: string; ownerId: string | null }[];
  actions: { id: string; title: string; ownerId: string | null; due: string | null }[];
}): Warning[] {
  const W: Warning[] = [];
  if (d.pillars > d.L.co) W.push({ key: "lim-co", sev: "amber", kind: "limCo", vars: { n: d.pillars, limit: d.L.co }, item: null });
  for (const [u, n] of Object.entries(d.teams)) if (n > d.L.team) W.push({ key: `lim-${u}`, sev: "amber", kind: "limTeam", vars: { unit: d.unitName(u), n, limit: d.L.team }, item: null });
  for (const k of d.krs) {
    if (!k.checkedIn && (k.status === "off_track" || k.status === "at_risk")) W.push({ key: `ck-${k.id}`, sev: k.status === "off_track" ? "red" : "amber", kind: k.status === "off_track" ? "noCkOff" : "noCkRisk", vars: { name: k.name, who: d.person(k.ownerId) }, item: `key_result:${k.id}` });
    const h = [...k.history, k.current].slice(-4), up = k.target >= k.baseline;
    if (h.length === 4 && (up ? h[1]! < h[0]! && h[2]! < h[1]! && h[3]! < h[2]! : h[1]! > h[0]! && h[2]! > h[1]! && h[3]! > h[2]!)) W.push({ key: `tr-${k.id}`, sev: "amber", kind: "falling", vars: { name: k.name, who: d.person(k.ownerId) }, item: `key_result:${k.id}` });
  }
  for (const m of d.kpis) if (m.status === "off_track") W.push({ key: `kp-${m.id}`, sev: "red", kind: "kpiOff", vars: { name: m.name, value: m.value, target: m.target }, item: `kpi:${m.id}` });
  for (const i of d.initiatives) {
    if (i.status === "delayed") W.push({ key: `in-${i.id}`, sev: "red", kind: "iniDelayed", vars: { name: i.name, who: d.person(i.ownerId) }, item: `initiative:${i.id}` });
    else if (i.due && i.due < d.today && i.status !== "completed") W.push({ key: `in-${i.id}`, sev: "red", kind: "iniPastDue", vars: { name: i.name, due: i.due }, item: `initiative:${i.id}` });
  }
  for (const x of d.tasks.filter((x) => !x.done && x.due && x.due < d.today).slice(0, 8)) W.push({ key: `ts-${x.id}`, sev: "amber", kind: "taskOverdue", vars: { name: x.name, who: d.person(x.ownerId), due: x.due! }, item: `task:${x.id}` });
  for (const x of d.staleDecisions) W.push({ key: `dc-${x.id}`, sev: "amber", kind: "decisionWaiting", vars: { name: x.title, who: d.person(x.ownerId) }, item: null });
  for (const a of d.actions.filter((a) => a.due && a.due < d.today).slice(0, 6)) W.push({ key: `ac-${a.id}`, sev: "amber", kind: "actionOverdue", vars: { name: a.title, who: d.person(a.ownerId) }, item: null });
  return W.sort((a, b) => (a.sev === "red" ? 0 : 1) - (b.sev === "red" ? 0 : 1));
}
export const warningScore = (W: Warning[]) => Math.max(0, 100 - W.filter((w) => w.sev === "red").length * 8 - W.filter((w) => w.sev === "amber").length * 3);

const STOP = ["with", "that", "from", "this", "into", "more", "core", "make", "every", "their", "which", "across"];
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 3 && !STOP.includes(w));
/** The pillar a recalled priority matches best, by shared words (prototype recallMatch). */
export function recallMatch(text: string, pillars: { id: string; name: string }[]) {
  const ws = words(text); let best: string | null = null, bs = 0;
  for (const p of pillars) { const s = words(p.name).filter((w) => ws.some((x) => x === w || (x.length > 4 && w.startsWith(x.slice(0, 5))))).length; if (s > bs) { bs = s; best = p.id; } }
  return best;
}
/** 6 · Priority recall (strategy pulse): share who can name at least three pillars (or all, when fewer), leaders and others; leader ranking consensus. */
export function pulse(resp: { personId: string; recall: string[]; ratings: Record<string, number>; rank: Record<string, number> | null }[], pillars: { id: string; name: string }[], isLeader: (id: string) => boolean) {
  const need = Math.min(3, pillars.length);
  const named = (r: (typeof resp)[number]) => new Set(r.recall.map((x) => recallMatch(x, pillars)).filter(Boolean)).size;
  const pass = (r: (typeof resp)[number]) => named(r) >= need;
  const L = resp.filter((r) => isLeader(r.personId)), O = resp.filter((r) => !isLeader(r.personId));
  const pct = (a: typeof resp) => pctOf(a.filter(pass).length, a.length);
  const avg = (k: string) => (resp.length ? Math.round((resp.reduce((s, r) => s + (r.ratings[k] ?? 0), 0) / resp.length) * 10) / 10 : null);
  const rk = L.filter((r) => r.rank);
  let consensus: number | null = null;
  if (rk.length > 1 && pillars.length > 1) {
    const ids = pillars.map((p) => p.id), mx = ids.length * Math.pow(ids.length - 1, 2); let tot = 0, c = 0;
    for (let i = 0; i < rk.length; i++) for (let j = i + 1; j < rk.length; j++) { tot += ids.reduce((s, id) => s + Math.pow((rk[i]!.rank![id] ?? ids.length) - (rk[j]!.rank![id] ?? ids.length), 2), 0); c++; }
    consensus = Math.round((1 - tot / c / mx) * 100);
  }
  return { n: resp.length, all: pct(resp), lead: pct(L), others: pct(O), leaders: L.length, othersN: O.length, need, consensus, line: avg("los1"), clear: avg("los2"), relevant: avg("rel"), manager: avg("mgr"), named };
}

/** 7 · Learning loop: finished or overdue initiatives with a retrospective. */
export function learningLoop(inis: { id: string; status: InitiativeStatus; due: string | null }[], hasRetro: (id: string) => boolean, today: string) {
  const C = inis.filter((i) => i.status === "completed" || (i.due && i.due < today));
  return { score: pctOf(C.filter((i) => hasRetro(i.id)).length, C.length), finished: C.map((i) => i.id) };
}

export const SCORE_KEYS = ["focus", "check", "kr", "dec", "warn", "recall", "retro"] as const;
export type ScoreKey = (typeof SCORE_KEYS)[number];
/** The weakest score (lowest, ignoring ones without data). */
export const weakest = (s: Record<ScoreKey, number | null>) => SCORE_KEYS.filter((k) => s[k] !== null).sort((a, b) => s[a]! - s[b]!)[0] ?? null;
/** Score band for colours: 70+, 40–69, below 40. */
export const band = (n: number | null): "on_track" | "at_risk" | "off_track" | "not_started" => (n === null ? "not_started" : n >= 70 ? "on_track" : n >= 40 ? "at_risk" : "off_track");
