import "server-only";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { meetingTemplates, meetings, actions, issues, decisions, tasks, kpis, people } from "@/db/schema";
import { getPeople } from "./queries";
import { executionVM } from "./execution";
import { quarterWeeks, weekOf, workWeek, dayLoad, sortIssues, scorecardRow, meetingRating } from "@/lib/domain/rhythm";
import { asOfDate } from "@/lib/domain/heatmap";
import { addDays } from "@/lib/domain/myWork";
import { canEditStrategy } from "@/lib/domain/permissions";
import { hasNotes, noteState } from "@/lib/domain/notes";
import { kpiStatus } from "@/lib/domain/progress";
import type { Ctx } from "./context";

const peopleMap = async (ctx: Ctx) => Object.fromEntries((await getPeople(ctx.org.id)).map((p) => [p.id, { name: p.name, initials: p.initials, color: p.color }]));

export async function templatesList(ctx: Ctx) {
  return db.select().from(meetingTemplates).where(eq(meetingTemplates.orgId, ctx.org.id)).orderBy(asc(meetingTemplates.sort));
}
export async function meetingsList(ctx: Ctx) {
  return db.select().from(meetings).where(eq(meetings.orgId, ctx.org.id)).orderBy(asc(meetings.date), asc(meetings.time));
}

/**
 * Meetings › All meetings (prototype vMeetings, vLRhythm, ovMeetings): templates (rituals) × the quarter's 13 weeks, every meeting,
 * the rhythm stats, and the overview (next 30 days by type, recent ratings, what is open from meetings).
 */
export async function allMeetingsVM(ctx: Ctx) {
  const [tpls, ms, acts, decs, iss] = await Promise.all([
    templatesList(ctx), meetingsList(ctx),
    db.select().from(actions).where(eq(actions.orgId, ctx.org.id)),
    db.select().from(decisions).where(eq(decisions.orgId, ctx.org.id)),
    db.select({ status: issues.status }).from(issues).where(eq(issues.orgId, ctx.org.id)),
  ]);
  const today = asOfDate(ctx.org.settings);
  const weeks = quarterWeeks(new Date(`${today}T12:00:00Z`));
  const qEnd = addDays(weeks[12]!, 7);
  const past = ms.filter((m) => m.date < today && m.date >= weeks[0]!);
  const rated = ms.filter((m) => m.date < today && Object.keys(m.ratings).length).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  const in30 = ms.filter((m) => m.date >= today && m.date <= addDays(today, 30));
  return {
    today, weeks, current: weekOf(today, weeks),
    templates: tpls.map((t, i) => ({ id: t.id, name: t.name, cadence: t.cadence, minutes: t.minutes, chair: t.chair, purpose: t.purpose, agenda: t.agenda, color: i % 8,
      next: ms.find((m) => m.templateId === t.id && m.date >= today && m.status !== "cancelled")?.id ?? null })),
    meetings: ms.map((m) => ({ id: m.id, name: m.name, date: m.date, time: m.time, minutes: m.minutes, chairId: m.chairId, status: m.status, templateId: m.templateId,
      inQuarter: m.date >= weeks[0]! && m.date < qEnd, rating: meetingRating(m.ratings),
      actions: acts.filter((x) => x.meetingId === m.id).length, decisions: decs.filter((x) => x.meetingId === m.id).length })),
    stats: {
      health: past.length ? Math.round((past.filter((m) => m.status === "held").length / past.length) * 100) : 100,
      decisions: decs.length, actionsOpen: acts.filter((a) => a.status === "open").length, actionsDone: acts.filter((a) => a.status === "done").length,
      writtenBack: acts.filter((a) => a.taskId).length,
    },
    overview: {
      next30: Object.entries(in30.reduce<Record<string, number>>((a, m) => { const k = m.templateId ?? ""; a[k] = (a[k] ?? 0) + 1; return a; }, {})).map(([id, n]) => ({ id, n })).sort((a, b) => b.n - a.n).slice(0, 5),
      in30: in30.length,
      ratings: rated.map((m) => ({ id: m.id, name: m.name, rating: meetingRating(m.ratings)! })),
      open: { actions: acts.filter((a) => a.status === "open").length, overdue: acts.filter((a) => a.status === "open" && a.due && a.due < today).length, toVote: decs.filter((x) => x.status === "proposed").length, issues: iss.filter((x) => x.status === "open").length },
    },
    people: await peopleMap(ctx),
  };
}
export type AllMeetingsVM = Awaited<ReturnType<typeof allMeetingsVM>>;

/** Meetings › Templates (prototype vTemplates, tplStats): each template with its colour, agenda stats, rating and next / last meeting. */
export async function meetingTemplatesVM(ctx: Ctx) {
  const [tpls, ms] = await Promise.all([templatesList(ctx), meetingsList(ctx)]);
  const today = asOfDate(ctx.org.settings);
  return tpls.map((t, i) => {
    const own = ms.filter((m) => m.templateId === t.id);
    const rated = own.map((m) => meetingRating(m.ratings)).filter((r): r is number => r != null);
    return { ...t, color: i % 8, insights: t.agenda.filter((a) => a.source).length,
      rating: rated.length ? Math.round((rated.reduce((a, b) => a + b, 0) / rated.length) * 10) / 10 : null,
      next: own.find((m) => m.date >= today && m.status !== "cancelled")?.date ?? null, last: [...own].reverse().find((m) => m.date < today && m.status === "held")?.date ?? null,
      upcoming: own.filter((m) => m.date >= today).length };
  });
}
export type MeetingTemplatesVM = Awaited<ReturnType<typeof meetingTemplatesVM>>;

/** Meetings › Notes (prototype nList, nReader): past meetings and any with notes or marks, newest first, with their notes, marks and outcomes. */
export async function notesVM(ctx: Ctx) {
  const [tpls, ms, acts, decs] = await Promise.all([templatesList(ctx), meetingsList(ctx),
    db.select({ m: actions.meetingId }).from(actions).where(eq(actions.orgId, ctx.org.id)), db.select({ m: decisions.meetingId }).from(decisions).where(eq(decisions.orgId, ctx.org.id))]);
  const today = asOfDate(ctx.org.settings);
  const list = ms.filter((m) => m.date <= today || hasNotes(m) || m.marks.length).sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
  return {
    today,
    templates: tpls.map((t, i) => ({ id: t.id, name: t.name, color: i % 8 })),
    notes: list.map((m) => ({ id: m.id, name: m.name, date: m.date, minutes: m.minutes, templateId: m.templateId, chairId: m.chairId, noteBy: m.noteBy ?? m.chairId,
      sections: m.noteSections, other: m.notes, marks: m.marks, state: noteState(m, today), attendees: Object.keys(m.ratings).length,
      actions: acts.filter((a) => a.m === m.id).length, decisions: decs.filter((x) => x.m === m.id).length,
      rollTo: Object.fromEntries(m.marks.filter((x) => x.to).map((x) => { const to = ms.find((y) => y.id === x.to); return [x.id, to ? { name: to.name, date: to.date } : null]; })) })),
    people: await peopleMap(ctx),
  };
}
export type NotesVM = Awaited<ReturnType<typeof notesVM>>;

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

/** Meetings › Actions & decisions (prototype vMActions, decCard, actRow): actions with their meeting and work item; decisions with votes and who decides. */
export async function actionsVM(ctx: Ctx) {
  const [acts, decs, ms, ppl] = await Promise.all([
    db.select().from(actions).where(eq(actions.orgId, ctx.org.id)).orderBy(asc(actions.due)),
    db.select().from(decisions).where(eq(decisions.orgId, ctx.org.id)).orderBy(desc(decisions.createdAt)),
    meetingsList(ctx), peopleMap(ctx),
  ]);
  const mName = (id: string | null) => ms.find((m) => m.id === id)?.name ?? "";
  return {
    today: asOfDate(ctx.org.settings), me: ctx.me.id, canDecide: canEditStrategy(ctx.actor),
    actions: acts.map((a) => ({ id: a.id, title: a.title, ownerId: a.ownerId, due: a.due, status: a.status, meeting: mName(a.meetingId), taskId: a.taskId })),
    decisions: decs.map((d) => ({ id: d.id, title: d.title, status: d.status, ownerId: d.ownerId, proposedBy: d.proposedBy, proposed: d.createdAt.toISOString().slice(0, 10), decidedAt: d.decidedAt, due: d.due, votes: d.votes,
      meeting: mName(d.meetingId), voters: Object.keys(ms.find((m) => m.id === d.meetingId)?.ratings ?? {}).length })),
    people: ppl,
  };
}
export type ActionsVM = Awaited<ReturnType<typeof actionsVM>>;

/** Meetings › Issues (prototype vIssues, ov missues): ranked open issues, solved ones, by meeting, with votes. */
export async function issuesVM(ctx: Ctx) {
  const [rows, ppl, tpls] = await Promise.all([db.select().from(issues).where(eq(issues.orgId, ctx.org.id)), peopleMap(ctx), templatesList(ctx)]);
  const list = sortIssues(rows.map((i) => ({ ...i, at: i.createdAt.getTime() })));
  return {
    today: asOfDate(ctx.org.settings), me: ctx.me.id,
    issues: list.map((i) => ({ id: i.id, title: i.title, raisedBy: i.raisedBy, rank: i.rank, votes: i.votes, status: i.status, solvedBy: i.solvedBy, solvedAt: i.solvedAt?.getTime() ?? null, solution: i.solution, at: i.at, templateId: i.templateId })),
    templates: tpls.map((t) => ({ id: t.id, name: t.name })), people: ppl,
  };
}
export type IssuesVM = Awaited<ReturnType<typeof issuesVM>>;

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
