import "server-only";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { meetingTemplates, meetings, actions, issues, decisions, tasks, kpis, people } from "@/db/schema";
import { getPeople } from "./queries";
import { executionVM } from "./execution";
import { quarterWeeks, weekOf, workWeek, dayLoad, sortIssues, scorecardRow } from "@/lib/domain/rhythm";
import { kpiStatus } from "@/lib/domain/progress";
import type { Ctx } from "./context";

const peopleMap = async (ctx: Ctx) => Object.fromEntries((await getPeople(ctx.org.id)).map((p) => [p.id, { name: p.name, initials: p.initials, color: p.color }]));

export async function templatesList(ctx: Ctx) {
  return db.select().from(meetingTemplates).where(eq(meetingTemplates.orgId, ctx.org.id)).orderBy(asc(meetingTemplates.sort));
}
export async function meetingsList(ctx: Ctx) {
  return db.select().from(meetings).where(eq(meetings.orgId, ctx.org.id)).orderBy(asc(meetings.date), asc(meetings.time));
}

/** Operating rhythm: templates × the quarter's 13 weeks. */
export async function rhythmVM(ctx: Ctx) {
  const [tpls, ms] = await Promise.all([templatesList(ctx), meetingsList(ctx)]);
  const weeks = quarterWeeks();
  const now = weekOf(new Date().toISOString().slice(0, 10), weeks);
  return {
    weeks, current: now,
    rows: tpls.map((t) => ({ id: t.id, name: t.name, cadence: t.cadence, cells: weeks.map((_, i) => ms.filter((m) => m.templateId === t.id && weekOf(m.date, weeks) === i).map((m) => ({ id: m.id, date: m.date, status: m.status }))) })),
  };
}

/** One meeting with its template's agenda, the scorecard and KPIs, history of the series, actions and decisions. */
export async function meetingVM(ctx: Ctx, id: string) {
  const [m] = await db.select().from(meetings).where(and(eq(meetings.orgId, ctx.org.id), eq(meetings.id, id)));
  if (!m) return null;
  const [tpl] = m.templateId ? await db.select().from(meetingTemplates).where(eq(meetingTemplates.id, m.templateId)) : [];
  const [exec, acts, decs, hist, ks, ppl] = await Promise.all([
    executionVM(ctx, null),
    db.select().from(actions).where(and(eq(actions.orgId, ctx.org.id), eq(actions.meetingId, id))),
    db.select().from(decisions).where(and(eq(decisions.orgId, ctx.org.id), eq(decisions.meetingId, id))),
    m.templateId ? db.select().from(meetings).where(and(eq(meetings.orgId, ctx.org.id), eq(meetings.templateId, m.templateId))).orderBy(desc(meetings.date)) : [],
    db.select().from(kpis).where(eq(kpis.orgId, ctx.org.id)),
    peopleMap(ctx),
  ]);
  return {
    meeting: m, template: tpl ?? null, people: ppl,
    agenda: tpl?.agenda ?? [],
    scorecard: ks.map((k) => ({ id: k.id, name: k.name, unitLabel: k.unitLabel, target: k.target, direction: k.direction, ownerId: k.ownerId, cells: scorecardRow(k, 6) })),
    kpis: ks.map((k) => ({ id: k.id, name: k.name, unitLabel: k.unitLabel, value: k.value, target: k.target, status: kpiStatus(k) })),
    krs: exec.krs.filter((k) => k.status === "off_track" || k.status === "at_risk").map((k) => ({ id: k.id, name: k.name, status: k.status, progress: k.progress, ownerId: k.ownerId })),
    actions: acts.map((a) => ({ id: a.id, title: a.title, ownerId: a.ownerId, due: a.due, status: a.status })),
    decisions: decs.map((d) => ({ id: d.id, title: d.title, status: d.status })),
    history: hist.filter((h) => h.id !== id && h.date <= m.date).slice(0, 6).map((h) => ({ id: h.id, date: h.date, status: h.status, notes: h.notes, rating: Object.values(h.ratings).length ? Math.round((Object.values(h.ratings).reduce((s, v) => s + v, 0) / Object.values(h.ratings).length) * 10) / 10 : null })),
  };
}
export type MeetingVM = NonNullable<Awaited<ReturnType<typeof meetingVM>>>;

export async function actionsVM(ctx: Ctx) {
  const [acts, decs, ms, ppl] = await Promise.all([
    db.select().from(actions).where(eq(actions.orgId, ctx.org.id)).orderBy(asc(actions.due)),
    db.select().from(decisions).where(eq(decisions.orgId, ctx.org.id)).orderBy(desc(decisions.createdAt)),
    meetingsList(ctx), peopleMap(ctx),
  ]);
  const mName = (id: string | null) => ms.find((m) => m.id === id)?.name ?? "";
  return {
    actions: acts.map((a) => ({ id: a.id, title: a.title, ownerId: a.ownerId, due: a.due, status: a.status, meeting: mName(a.meetingId) })),
    decisions: decs.map((d) => ({ id: d.id, title: d.title, status: d.status, ownerId: d.ownerId ?? d.proposedBy, decidedAt: d.decidedAt, meeting: mName(d.meetingId) })),
    people: ppl,
  };
}

export async function issuesVM(ctx: Ctx) {
  const [rows, ppl] = await Promise.all([db.select().from(issues).where(eq(issues.orgId, ctx.org.id)), peopleMap(ctx)]);
  return { issues: sortIssues(rows).map((i) => ({ id: i.id, title: i.title, raisedBy: i.raisedBy, rank: i.rank, votes: i.votes, status: i.status, solvedBy: i.solvedBy, solvedAt: i.solvedAt?.getTime() ?? null, solution: i.solution, at: i.createdAt.getTime() })), people: ppl };
}

export async function scorecardVM(ctx: Ctx) {
  const ks = await db.select().from(kpis).where(eq(kpis.orgId, ctx.org.id));
  const weeks = quarterWeeks().slice(0, 13);
  return { weeks, rows: ks.map((k) => ({ id: k.id, name: k.name, unitLabel: k.unitLabel, target: k.target, direction: k.direction, ownerId: k.ownerId, cells: scorecardRow(k, 13) })), people: await peopleMap(ctx) };
}

/** My week: my tasks planned per day against my daily capacity. */
export async function myWeekVM(ctx: Ctx) {
  const days = workWeek();
  const [mine, [me]] = await Promise.all([
    db.select().from(tasks).where(and(eq(tasks.orgId, ctx.org.id), eq(tasks.ownerId, ctx.me.id))),
    db.select({ capacity: people.capacityHours }).from(people).where(eq(people.id, ctx.me.id)),
  ]);
  const open = mine.filter((t) => t.status !== "done");
  return {
    days, load: dayLoad(days, open, me?.capacity ?? 6), capacity: me?.capacity ?? 6,
    tasks: open.map((t) => ({ id: t.id, name: t.name, estimate: t.estimate ?? 1, plannedOn: t.plannedOn, due: t.due, status: t.status })),
  };
}
