import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { checkIns, decisions, issues, actions, tasks, members, pulseRuns, pulseResponses, retrospectives, keyResults } from "@/db/schema";
import { executionVM } from "./execution";
import { getPeople, getUnits } from "./queries";
import { asOfDate } from "@/lib/domain/heatmap";
import { checkInsPerWeek } from "@/lib/domain/overview";
import { focus, checkDiscipline, krChecks, krQuality, decisionClarity, warnings, warningScore, pulse, learningLoop, weakest, DEFAULT_LIMITS, type Limits, type ScoreKey } from "@/lib/domain/health";
import type { Ctx } from "./context";

const num = (v: number, u: string) => `${v.toLocaleString("en-GB")}${u === "%" ? " %" : u ? ` ${u}` : ""}`;

/** Strategy › Health (prototype vHealth, hOverview, hMore): seven scores, early warnings, and the data behind each section. */
export async function healthVM(ctx: Ctx, deptId: string | null) {
  const today = asOfDate(ctx.org.settings);
  const L: Limits = { ...DEFAULT_LIMITS, ...((ctx.org.settings as { limits?: Partial<Limits> }).limits ?? {}) };
  const [d, cks, ds, iss, acts, ts, mem, units, ppl, runs, resp, retros, krRows] = await Promise.all([
    executionVM(ctx, deptId),
    db.select().from(checkIns).where(eq(checkIns.orgId, ctx.org.id)),
    db.select().from(decisions).where(eq(decisions.orgId, ctx.org.id)).orderBy(desc(decisions.createdAt)),
    db.select().from(issues).where(eq(issues.orgId, ctx.org.id)),
    db.select().from(actions).where(eq(actions.orgId, ctx.org.id)),
    db.select().from(tasks).where(eq(tasks.orgId, ctx.org.id)),
    db.select().from(members).where(eq(members.orgId, ctx.org.id)),
    getUnits(ctx.org.id), getPeople(ctx.org.id),
    db.select().from(pulseRuns).where(eq(pulseRuns.orgId, ctx.org.id)).orderBy(desc(pulseRuns.at)),
    db.select().from(pulseResponses).where(eq(pulseResponses.orgId, ctx.org.id)),
    db.select().from(retrospectives).where(eq(retrospectives.orgId, ctx.org.id)),
    db.select({ id: keyResults.id, kind: keyResults.kind, leadId: keyResults.leadId, history: keyResults.history }).from(keyResults).where(eq(keyResults.orgId, ctx.org.id)),
  ]);
  const plan = d.plan, P = plan.progress;
  const unitOf = (pid: string | null) => (pid ? mem.find((m) => m.personId === pid && m.isPrimary)?.unitId ?? mem.find((m) => m.personId === pid)?.unitId ?? null : null);
  const person = (id: string | null) => (id ? ppl.find((p) => p.id === id)?.name ?? "" : "");
  const unitName = (id: string) => units.find((u) => u.id === id)?.name ?? "";
  const weekAgo = new Date(Date.parse(`${today}T23:59:59Z`) - 7 * 864e5);
  const krx = (id: string) => krRows.find((r) => r.id === id);
  const krs = plan.keyResults.map((k) => ({ ...k, unitId: unitOf(k.ownerId), checkedIn: cks.some((c) => c.targetType === "key_result" && c.targetId === k.id && c.createdAt >= weekAgo), kind: krx(k.id)?.kind ?? null, leadId: krx(k.id)?.leadId ?? null, history: krx(k.id)?.history ?? [], deadline: plan.objectives.find((o) => o.id === k.objectiveId)?.due ?? null }));

  const f = focus({ pillars: plan.pillars.length, objectives: plan.objectives.map((o) => ({ unitId: o.unitId, pillarId: o.pillarId })), initiatives: plan.initiatives.map((i) => ({ objectiveId: i.objectiveId })) }, L);
  const c = checkDiscipline(krs);
  const kq = krQuality(krs.map((k) => ({ id: k.id, name: k.name, baseline: k.baseline, target: k.target, ownerId: k.ownerId, deadline: k.deadline, kind: k.kind, leadId: k.leadId })), (id) => krs.some((k) => k.id === id) || d.kpis.some((m) => m.id === id));
  const dc = decisionClarity(ds.map((x) => ({ id: x.id, title: x.title, status: x.status, ownerId: x.ownerId, due: x.due, created: x.createdAt.toISOString().slice(0, 10), decided: x.decidedAt })), iss.filter((i) => i.solvedAt).map((i) => ({ raised: i.createdAt.toISOString().slice(0, 10), solved: i.solvedAt!.toISOString().slice(0, 10) })), today);
  const W = warnings({
    pillars: plan.pillars.length, teams: f.teams, unitName, person, L, today,
    krs: krs.map((k) => ({ id: k.id, name: k.name, ownerId: k.ownerId, status: k.status, checkedIn: k.checkedIn, history: k.history, current: k.current, baseline: k.baseline, target: k.target })),
    kpis: d.kpis.map((m) => ({ id: m.id, name: m.name, status: m.status, value: num(m.value, m.unitLabel), target: num(m.target, m.unitLabel) })),
    initiatives: plan.initiatives.map((i) => ({ id: i.id, name: i.name, ownerId: i.ownerId, status: i.status, due: i.due })),
    tasks: ts.filter((x) => x.initiativeId).map((x) => ({ id: x.id, name: x.name, ownerId: x.ownerId, done: x.status === "done", due: x.due })),
    staleDecisions: dc.stale.map((x) => ({ id: x.id, title: x.title, ownerId: x.ownerId })),
    actions: acts.filter((a) => a.status === "open").map((a) => ({ id: a.id, title: a.title, ownerId: a.ownerId, due: a.due })),
  });
  const raised = new Set(iss.map((i) => i.sourceKey).filter(Boolean) as string[]);
  const run = runs[0] ?? null;
  const leaders = new Set([...units.map((u) => u.leadId).filter(Boolean) as string[]]);
  const pr = run ? pulse(resp.filter((r) => r.runId === run.id).map((r) => ({ personId: r.personId, recall: r.recall, ratings: r.ratings, rank: r.rank })), plan.pillars.map((p) => ({ id: p.id, name: p.name })), (id) => leaders.has(id)) : null;
  const ll = learningLoop(plan.initiatives.map((i) => ({ id: i.id, status: i.status, due: i.due })), (id) => retros.some((r) => r.targetType === "initiative" && r.targetId === id), today);
  const scores: Record<ScoreKey, number | null> = { focus: f.score, check: c.score, kr: kq.score, dec: dc.score, warn: warningScore(W), recall: pr?.all ?? null, retro: ll.score };
  const kindCount = (k: string) => W.filter((w) => w.kind === k).length;
  const mine = run ? resp.find((r) => r.runId === run.id && r.personId === ctx.me.id) ?? null : null;

  return {
    today, limits: L, scores, weakest: weakest(scores), people: plan.people,
    warnings: W.map((w) => ({ ...w, raised: raised.has(w.key) })),
    warnKinds: [...new Set(W.map((w) => w.kind))].map((k) => ({ kind: k, n: kindCount(k), red: W.some((w) => w.kind === k && w.sev === "red"), sample: W.find((w) => w.kind === k)!.vars })),
    weekly: checkInsPerWeek(cks.map((x) => ({ at: x.week, status: x.status })), today).map((w, i) => ({ index: i + 1, on: w.on, risk: w.risk, off: w.off })),
    focus: { pillars: plan.pillars.length, teams: Object.entries(f.teams).map(([id, n]) => ({ id, name: unitName(id), n })).sort((a, b) => b.n - a.n), orphP: f.orphP },
    check: { n: c.n, d: c.d, teams: Object.entries(c.by).map(([id, x]) => ({ id, name: unitName(id), n: x.n, d: x.d, missing: [...x.missing].map(person) })) },
    kr: { ...kq, rows: krs.map((k) => ({ id: k.id, name: k.name, objective: plan.objectives.find((o) => o.id === k.objectiveId)?.name ?? "", ownerId: k.ownerId, kind: k.kind, leadId: k.leadId, checks: krChecks({ id: k.id, name: k.name, baseline: k.baseline, target: k.target, ownerId: k.ownerId, deadline: k.deadline, kind: k.kind, leadId: k.leadId }) })),
      leadOptions: [...krs.map((k) => ({ value: k.id, label: k.name })), ...d.kpis.map((m) => ({ value: m.id, label: m.name }))] },
    dec: { ownP: dc.ownP, dueP: dc.dueP, cycle: dc.cycle, stale: dc.stale.length, rows: d.decisions.map((x) => ({ ...x, due: ds.find((y) => y.id === x.id)?.due ?? null })) },
    pulse: pr ? { label: run!.label, at: run!.at, ...pr, named: undefined, answered: !!mine, mine: mine ? { recall: mine.recall } : null, pillars: plan.pillars.map((p) => ({ id: p.id, name: p.name })) } : null,
    retro: { score: ll.score, rows: ll.finished.map((id) => { const i = plan.initiatives.find((x) => x.id === id)!; return { id, name: i.name, ownerId: i.ownerId, done: retros.some((r) => r.targetType === "initiative" && r.targetId === id) }; }) },
    kpis: d.kpis, decisionsCanDecide: false,
    plan: { progress: P.plan.progress },
  };
}
export type HealthVM2 = Awaited<ReturnType<typeof healthVM>>;
