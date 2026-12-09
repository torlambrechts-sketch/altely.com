import "server-only";
import { sprintDay, sprintPoints, wsCode } from "@/lib/domain/myWork";
import { noteState } from "@/lib/domain/notes";
import { asc, desc, eq, ne } from "drizzle-orm";
import { db } from "@/db/client";
import { checkIns, kpis, tasks, decisions, actions, meetings, meetingTemplates, dependencies, events, allocations, sprints, workspaces, issues } from "@/db/schema";
import { getPlan } from "./strategy";
import { getPeople, getUnits, getMembers } from "./queries";
import { descendantIds, type HomeView } from "@/lib/domain/units";
import { foundationItems, foundations } from "@/db/schema";
import { and, isNull } from "drizzle-orm";
import { asOfDate } from "@/lib/domain/heatmap";
import { kpiStatus } from "@/lib/domain/progress";
import { scopeData, homeOverview, weekTasks, taskGroups, movedText, krOrder, ambitionProgress, unitTiles, unitHealth, type Scope, type HKr, type HIni, type HTask } from "@/lib/domain/homeDash";
import type { Ctx } from "./context";

const DAY = 864e5;

/** Everything the home dashboards read, for the whole org; scoping happens in lib/domain/homeDash. */
export async function homeData(ctx: Ctx) {
  const org = ctx.org.id;
  const today = asOfDate(ctx.org.settings);
  const [plan, cks, ks, ts, ds, as, ms, tpls, deps, evs, al, sps, wss, ppl] = await Promise.all([
    getPlan(ctx),
    db.select({ targetType: checkIns.targetType, targetId: checkIns.targetId, at: checkIns.createdAt }).from(checkIns).where(eq(checkIns.orgId, org)),
    db.select().from(kpis).where(eq(kpis.orgId, org)),
    db.select().from(tasks).where(eq(tasks.orgId, org)),
    db.select().from(decisions).where(eq(decisions.orgId, org)).orderBy(desc(decisions.createdAt)),
    db.select().from(actions).where(eq(actions.orgId, org)),
    db.select().from(meetings).where(eq(meetings.orgId, org)),
    db.select().from(meetingTemplates).where(eq(meetingTemplates.orgId, org)),
    db.select().from(dependencies).where(and(eq(dependencies.orgId, org), ne(dependencies.fromType, "objective"))),
    db.select().from(events).where(eq(events.orgId, org)).orderBy(desc(events.createdAt)).limit(40),
    db.select({ personId: allocations.personId, workspaceId: allocations.workspaceId }).from(allocations).where(eq(allocations.orgId, org)),
    db.select({ id: sprints.id, status: sprints.status, name: sprints.name }).from(sprints).where(eq(sprints.orgId, org)),
    db.select({ id: workspaces.id, ownerId: workspaces.ownerId, name: workspaces.name, status: workspaces.status }).from(workspaces).where(eq(workspaces.orgId, org)),
    getPeople(org),
  ]);
  const weekAgo = new Date(new Date(`${today}T23:59:59Z`).getTime() - 7 * DAY);
  const krSorted = [...plan.keyResults].sort((a, b) => a.sort - b.sort);
  const krs: HKr[] = krSorted.map((k) => ({ id: k.id, name: k.name, objectiveId: k.objectiveId, ownerId: k.ownerId, status: k.status, progress: plan.roll.kr.get(k.id) ?? 0,
    checkedIn: cks.some((c) => c.targetType === "key_result" && c.targetId === k.id && c.at >= weekAgo) }));
  // An initiative moves its own key result, or else the first key result of its objective (prototype iniKr).
  const inis: HIni[] = plan.initiatives.map((i) => ({ id: i.id, name: i.name, objectiveId: i.objectiveId, keyResultId: i.keyResultId ?? krSorted.find((k) => k.objectiveId === i.objectiveId)?.id ?? null, ownerId: i.ownerId, status: i.status, progress: i.progress, due: i.due }));
  const allTasks: HTask[] = ts.map((t) => ({ id: t.id, name: t.name, ownerId: t.ownerId, initiativeId: t.initiativeId, workspaceId: t.workspaceId, sprintId: t.sprintId, done: t.status === "done", due: t.due }));
  return {
    today, plan, krs, inis, allTasks, ms, tpls, deps, evs, al, sps, wss, ppl,
    kpis: ks.map((k) => ({ id: k.id, name: k.name, ownerId: k.ownerId, status: kpiStatus(k) })),
    decisions: ds.filter((d) => d.status === "proposed").map((d) => ({ id: d.id, title: d.title, proposedBy: d.proposedBy, voters: Object.keys(d.votes) })),
    actions: as.filter((a) => a.status === "open").map((a) => ({ id: a.id, title: a.title, ownerId: a.ownerId, due: a.due })),
    actionRows: as.filter((a) => a.status === "open").map((a) => ({ id: a.id, title: a.title, ownerId: a.ownerId, due: a.due, meetingId: a.meetingId })),
    decisionRows: ds.filter((x) => x.status === "proposed").map((x) => ({ id: x.id, title: x.title, for: Object.values(x.votes).filter((v) => v === "for").length, against: Object.values(x.votes).filter((v) => v === "against").length })),
    krDetail: Object.fromEntries(plan.keyResults.map((k) => [k.id, { current: k.current, target: k.target, unitLabel: k.unitLabel }])),
    kpiDetail: ks.map((k) => ({ id: k.id, name: k.name, value: k.value, target: k.target, unitLabel: k.unitLabel, status: kpiStatus(k) })),
    sprintNames: Object.fromEntries(sps.map((x) => [x.id, x.name])),
  };
}

const NAMES: Record<string, (p: Awaited<ReturnType<typeof homeData>>["plan"], id: string) => string | undefined> = {
  key_result: (p, id) => p.keyResults.find((x) => x.id === id)?.name,
  initiative: (p, id) => p.initiatives.find((x) => x.id === id)?.name,
  objective: (p, id) => p.objectives.find((x) => x.id === id)?.name,
  pillar: (p, id) => p.pillars.find((x) => x.id === id)?.name,
};

/** Home › My dashboard (prototype homeHead + lpHomeWeek + dashTabs 'home'). */
export async function myDashboardVM(ctx: Ctx) {
  const d = await homeData(ctx);
  const me = ctx.me.id;
  const mySprints = new Set(d.allTasks.filter((t) => t.ownerId === me && t.sprintId).map((t) => t.sprintId!).filter((id) => d.sps.find((s) => s.id === id)?.status === "active"));
  const myWs = new Set([...d.wss.filter((w) => w.ownerId === me).map((w) => w.id), ...d.al.filter((a) => a.personId === me).map((a) => a.workspaceId)]);
  const scope = scopeData([me], { krs: d.krs, inis: d.inis, kpis: d.kpis, tasks: d.allTasks, decisions: d.decisions, actions: d.actions, sprintIds: [...mySprints], workspaceIds: [...myWs] });
  const overview = homeOverview(scope, d.today, { scoped: true });
  const people = Object.fromEntries(d.ppl.map((p) => [p.id, { name: p.name, initials: p.initials, color: p.color }]));
  const pname = (id: string | null) => (id ? people[id]?.name ?? "" : "");
  const itemName = (type: string, id: string) => NAMES[type]?.(d.plan, id) ?? "";

  // Needs you: decisions to vote, my key results without a check-in this week, what blocks the plan.
  const needs = [
    ...d.decisions.slice(0, 3).map((x) => ({ id: `dec:${x.id}`, tone: "off_track" as const, action: "decide" as const, title: x.title, meta: { key: "hd.proposedBy", vars: { who: pname(x.proposedBy) } }, target: x.id })),
    ...d.krs.filter((k) => k.ownerId === me && !k.checkedIn).map((k) => ({ id: `ck:${k.id}`, tone: "at_risk" as const, action: "checkin" as const, title: k.name, meta: { key: "hd.yourKr", vars: {} }, target: k.id })),
    ...d.deps.filter((x) => x.kind === "blocks" && x.status !== "resolved").slice(0, 2).flatMap((x) => {
      const a = itemName(x.fromType, x.fromId), b = itemName(x.toType, x.toId);
      return a && b ? [{ id: `dep:${x.id}`, tone: "off_track" as const, action: "unblock" as const, title: `${a} → ${b}`, meta: { key: x.note ? "hd.raw" : "hd.dependency", vars: { text: x.note } }, target: `${x.toType}:${x.toId}` }] : [];
    }),
  ];
  const objectives = [...d.plan.objectives].sort((a, b) => a.sort - b.sort).slice(0, 8).map((o) => ({ id: o.id, name: o.name, progress: d.plan.roll.obj.get(o.id)?.progress ?? 0, status: d.plan.roll.obj.get(o.id)?.status ?? "not_started" }));
  const unitOf = (type: string, id: string) => (type === "key_result" ? d.plan.keyResults.find((k) => k.id === id)?.unitLabel ?? "" : "");
  const moved = d.evs.filter((e) => NAMES[e.entityType]).slice(0, 7).map((e) => ({ id: e.id, actorId: e.actorId, at: e.createdAt.toISOString().slice(0, 10), key: `${e.entityType}:${e.entityId}`,
    text: movedText({ entityType: e.entityType, field: e.field, kind: e.kind, name: itemName(e.entityType, e.entityId), before: e.before, after: e.after, unit: unitOf(e.entityType, e.entityId), person: pname }) }));
  const pillars = [...d.plan.pillars].sort((a, b) => a.sort - b.sort).map((p) => ({ id: p.id, name: p.name, progress: d.plan.roll.pillar.get(p.id)?.progress ?? 0, status: d.plan.roll.pillar.get(p.id)?.status ?? "not_started" }));

  const tplOf = (id: string | null) => d.tpls.find((x) => x.id === id);
  // A ritual has a fixed time; per-person meetings (1-1s) have none (prototype lpNextMeet skips 1-1 check-ins).
  const upcoming = d.ms.filter((m) => m.status === "planned" && m.date >= d.today && !!m.time).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  const nx = upcoming[0];
  const next = nx ? { id: nx.id, name: nx.name, date: nx.date, time: nx.time, agenda: tplOf(nx.templateId)?.agenda.length ?? 0 } : null;
  const comingUp = upcoming.filter((m) => m.date <= new Date(new Date(`${d.today}T00:00:00Z`).getTime() + 14 * DAY).toISOString().slice(0, 10)).slice(0, 6).map((m) => ({ id: m.id, name: m.name, date: m.date, time: m.time }));

  const iniName = (id: string | null) => (id ? d.inis.find((i) => i.id === id)?.name ?? "" : "");
  const myTasks = scope.tasks.map((t) => ({ ...t, initiative: iniName(t.initiativeId) }));
  return {
    today: d.today, overview, pillars, needs, objectives, moved, next, comingUp, people,
    week: weekTasks(myTasks, d.today), groups: taskGroups(myTasks, d.today),
    krs: scope.krs.map((k) => ({ ...k, objective: d.plan.objectives.find((o) => o.id === k.objectiveId)?.name ?? "" })),
    inis: scope.inis,
    decisions: d.decisions.map((x) => ({ id: x.id, title: x.title })),
    actions: d.actions.map((a) => ({ ...a, owner: pname(a.ownerId) })),
    writtenBack: [] as { id: string; title: string }[],
  };
}
export type MyDashboardVM = Awaited<ReturnType<typeof myDashboardVM>>;

/** Sidebar counts for Home: my goals, key results without a check-in this week, my open tasks. */
export async function homeBadges(ctx: Ctx) {
  const { goals, keyResults } = await import("@/db/schema");
  const today = asOfDate(ctx.org.settings);
  const weekAgo = new Date(new Date(`${today}T23:59:59Z`).getTime() - 7 * DAY);
  const [gs, ks, cks, ts] = await Promise.all([
    db.select({ p: goals.personId }).from(goals).where(eq(goals.orgId, ctx.org.id)),
    db.select({ id: keyResults.id }).from(keyResults).where(eq(keyResults.orgId, ctx.org.id)),
    db.select({ t: checkIns.targetType, id: checkIns.targetId, at: checkIns.createdAt }).from(checkIns).where(eq(checkIns.orgId, ctx.org.id)),
    db.select({ o: tasks.ownerId, s: tasks.status }).from(tasks).where(eq(tasks.orgId, ctx.org.id)),
  ]);
  return {
    myGoals: gs.filter((g) => g.p === ctx.me.id).length,
    checkinsDue: ks.filter((k) => !cks.some((c) => c.t === "key_result" && c.id === k.id && c.at >= weekAgo)).length,
    myWork: ts.filter((x) => x.o === ctx.me.id && x.s !== "done").length,
    activeSprints: (await db.select({ s: sprints.status }).from(sprints).where(eq(sprints.orgId, ctx.org.id))).filter((x) => x.s === "active").length,
    workspaces: (await db.select({ id: workspaces.id }).from(workspaces).where(eq(workspaces.orgId, ctx.org.id))).length,
    ...(await meetingBadges(ctx, today)),
  };
}

/** Home › Team, Department, Organization (prototype vDash + dashBody + dashTabs): the unit's people decide the scope. */
export async function unitDashboardVM(ctx: Ctx, view: Exclude<HomeView, "my">, unitId: string, peopleIds: string[]) {
  const d = await homeData(ctx);
  const [units, ts, fItems] = await Promise.all([
    getUnits(ctx.org.id),
    db.select({ id: tasks.id, sprintId: tasks.sprintId, status: tasks.status, estimate: tasks.estimate }).from(tasks).where(eq(tasks.orgId, ctx.org.id)),
    view === "organization" ? db.select({ section: foundationItems.section, extra: foundationItems.extra }).from(foundationItems).innerJoin(foundations, eq(foundations.id, foundationItems.foundationId)).where(and(eq(foundations.orgId, ctx.org.id), isNull(foundations.unitId))) : Promise.resolve([]),
  ]);
  const people = Object.fromEntries(d.ppl.map((p) => [p.id, { name: p.name, initials: p.initials, color: p.color, title: p.title }]));
  const today = d.today;
  const in14 = new Date(new Date(`${today}T00:00:00Z`).getTime() + 14 * DAY).toISOString().slice(0, 10);
  const weekAgo = new Date(new Date(`${today}T00:00:00Z`).getTime() - 7 * DAY).toISOString().slice(0, 10);
  const tplOf = (id: string | null) => d.tpls.find((x) => x.id === id);
  const activeSprints = new Set(d.sps.filter((s) => s.status === "active").map((s) => s.id));

  const scopeOf = (ps: string[]) => {
    const P = new Set(ps);
    const sp = new Set(d.allTasks.filter((t) => t.ownerId && P.has(t.ownerId) && t.sprintId && activeSprints.has(t.sprintId)).map((t) => t.sprintId!));
    const ws = new Set([...d.wss.filter((w) => w.ownerId && P.has(w.ownerId)).map((w) => w.id), ...d.al.filter((a) => a.personId && P.has(a.personId)).map((a) => a.workspaceId)]);
    return { s: scopeData(ps, { krs: d.krs, inis: d.inis, kpis: d.kpis, tasks: d.allTasks, decisions: d.decisions, actions: d.actions, sprintIds: [...sp], workspaceIds: [...ws] }), sprints: [...sp], workspaces: [...ws] };
  };
  const all = view === "organization";
  const sc = scopeOf(peopleIds);
  // The organization sees the whole plan, not only what its people own (prototype orgOv without a scope).
  const scope: Scope = all ? { krs: d.krs, inis: d.inis, kpis: d.kpis, tasks: d.allTasks, decisions: d.decisions, actions: d.actions } : sc.s;
  const P = new Set(peopleIds);
  const meetings = d.ms.filter((m) => m.status === "planned" && m.date >= today && m.date <= in14 && !!m.time && !["Weekly", "Bi-weekly"].includes(tplOf(m.templateId)?.cadence ?? "") && (all || (m.chairId && P.has(m.chairId))))
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  const sprintPts = sc.sprints.map((id) => { const L = ts.filter((t) => t.sprintId === id); return { done: L.filter((t) => t.status === "done").reduce((a, t) => a + (t.estimate ?? 0), 0), total: L.reduce((a, t) => a + (t.estimate ?? 0), 0) }; });
  const overview = homeOverview(scope, today, { scoped: !all });
  if (all) overview.stats.unshift({ value: `${ambitionProgress(fItems.filter((x) => x.section === "ambition").map((x) => x.extra as { base?: number; current?: number; target?: number }))} %`, labelKey: "hd.stat.ambition", labelVars: { year: (ctx.org.settings as { period?: string } | null)?.period?.match(/\d{4}/g)?.pop() ?? "" }, go: "foundation" });
  const tiles = unitTiles(scope, { today, doneThisWeek: scope.tasks.filter((t) => t.done && t.due && t.due >= weekAgo && t.due <= today).length, sprints: sprintPts, meetings: meetings.length });

  const unit = units.find((u) => u.id === unitId) ?? null;
  const subs = units.filter((u) => u.parentId === unitId);
  const mem = await getMembers(ctx.org.id, units.map((u) => u.id));
  const unitRows = subs.map((u) => {
    const ids = new Set(descendantIds(units, u.id));
    const s = scopeOf([...new Set(mem.filter((m) => ids.has(m.unitId)).map((m) => m.personId))]).s;
    return { id: u.id, name: u.name, type: u.type, leadId: u.leadId, headcount: u.headcount, krAvg: s.krs.length ? Math.round(s.krs.reduce((a, k) => a + k.progress, 0) / s.krs.length) : null, weak: s.krs.filter((k) => k.status === "off_track" || k.status === "at_risk").length, open: s.tasks.filter((t) => !t.done).length, overdue: s.tasks.filter((t) => !t.done && t.due && t.due < today).length, health: unitHealth(s, today) };
  });
  const peopleRows = peopleIds.map((id) => {
    const mine = d.allTasks.filter((t) => t.ownerId === id), open = mine.filter((t) => !t.done);
    const krs = d.krs.filter((k) => k.ownerId === id);
    const inProgress = ts.filter((t) => open.some((o) => o.id === t.id) && (t.status === "in_progress" || t.status === "in_review")).reduce((a, t) => a + (t.estimate ?? 0), 0);
    return { id, open: open.length, points: inProgress, overdue: open.filter((t) => t.due && t.due < today).length, krAvg: krs.length ? Math.round(krs.reduce((a, k) => a + k.progress, 0) / krs.length) : null };
  });
  const sprintRows = sc.sprints.map((id, i) => ({ id, name: d.sprintNames[id] ?? "", ...sprintPts[i]! }));
  const wsRows = sc.workspaces.map((id) => { const L = d.allTasks.filter((t) => t.workspaceId === id); const w = d.wss.find((x) => x.id === id); return { id, name: w?.name ?? "", status: w?.status ?? "on_track", done: L.filter((t) => t.done).length, n: L.length, overdue: L.filter((t) => !t.done && t.due && t.due < today).length }; }).filter((w) => w.name);
  const mName = (id: string | null) => d.ms.find((m) => m.id === id)?.name ?? "";
  return {
    view, today, people, overview, tiles,
    unit: unit ? { id: unit.id, name: unit.name, leadId: unit.leadId, headcount: unit.headcount, subs: subs.length } : null,
    krs: krOrder(scope.krs).map((k) => ({ ...k, ...(d.krDetail[k.id] ?? { current: 0, target: 0, unitLabel: "" }), objective: d.plan.objectives.find((o) => o.id === k.objectiveId)?.name ?? "" })),
    inis: scope.inis,
    kpis: d.kpiDetail.filter((k) => all || scope.kpis.some((x) => x.id === k.id)),
    pillars: [...d.plan.pillars].sort((a, b) => a.sort - b.sort).map((p) => ({ id: p.id, name: p.name, ownerId: p.ownerId, objectives: d.plan.objectives.filter((o) => o.pillarId === p.id && !o.runTheBusiness).length, progress: d.plan.roll.pillar.get(p.id)?.progress ?? 0, status: d.plan.roll.pillar.get(p.id)?.status ?? "not_started" })),
    units: unitRows, peopleRows, sprints: sprintRows, workspaces: wsRows,
    tasks: taskGroups(scope.tasks.map((t) => ({ ...t, owner: people[t.ownerId ?? ""]?.name ?? "" })), today),
    meetings: meetings.slice(0, 5).map((m) => ({ id: m.id, name: m.name, date: m.date })),
    actions: d.actionRows.filter((a) => scope.actions.some((x) => x.id === a.id)).map((a) => ({ ...a, meeting: mName(a.meetingId) })),
    decisions: d.decisionRows.filter((x) => scope.decisions.some((y) => y.id === x.id)),
  };
}
export type UnitDashboardVM = Awaited<ReturnType<typeof unitDashboardVM>>;

/** Sidebar widgets named by nav rows of kind list/card: the pillars with progress, and the next ritual (prototype planPanel). */
export async function sidebarWidgets(ctx: Ctx) {
  const today = asOfDate(ctx.org.settings);
  const [plan, ms, deps, sps, wss, ts] = await Promise.all([getPlan(ctx), db.select().from(meetings).where(eq(meetings.orgId, ctx.org.id)), db.select({ kind: dependencies.kind }).from(dependencies).where(and(eq(dependencies.orgId, ctx.org.id), ne(dependencies.fromType, "objective"))),
    db.select().from(sprints).where(eq(sprints.orgId, ctx.org.id)).orderBy(asc(sprints.start)), db.select().from(workspaces).where(eq(workspaces.orgId, ctx.org.id)).orderBy(asc(workspaces.rank)),
    db.select({ sprintId: tasks.sprintId, ownerId: tasks.ownerId, status: tasks.status, estimate: tasks.estimate }).from(tasks).where(eq(tasks.orgId, ctx.org.id))]);
  const active = sps.filter((s) => s.status === "active");
  const tpls = await db.select({ id: meetingTemplates.id, cadence: meetingTemplates.cadence }).from(meetingTemplates).where(eq(meetingTemplates.orgId, ctx.org.id)).orderBy(asc(meetingTemplates.sort));
  // Routine rituals (weekly and bi-weekly check-ins) stay out of "Coming up".
  const routine = new Set(tpls.filter((x) => /weekly/i.test(x.cadence)).map((x) => x.id));
  const next = ms.filter((m) => m.status === "planned" && m.date >= today && !!m.time).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))[0];
  return {
    pillars: [...plan.pillars].sort((a, b) => a.sort - b.sort).map((p) => ({ id: p.id, name: p.name, progress: plan.roll.pillar.get(p.id)?.progress ?? 0, status: plan.roll.pillar.get(p.id)?.status ?? "not_started" })),
    nextRitual: next ? { id: next.id, name: next.name, date: next.date } : null,
    links: { n: deps.length, blockers: deps.filter((x) => x.kind === "blocks").length },
    /** Meetings › Coming up (prototype meetPanel): the next six meetings, routine check-ins and 1-1s left out. */
    comingUp: ms.filter((m) => m.date >= today && m.status !== "cancelled" && !routine.has(m.templateId ?? "")).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)).slice(0, 6)
      .map((m) => ({ id: m.id, name: m.name, date: m.date, color: Math.max(0, tpls.findIndex((x) => x.id === m.templateId)) % 8 })),
    activeSprints: active.map((s) => ({ id: s.id, name: s.name, day: sprintDay(s.start, s.end, today), pct: sprintPoints(ts.filter((t) => t.sprintId === s.id)).pct })),
    workspaces: wss.map((w) => ({ id: w.id, name: w.name, code: w.code || wsCode(w.name), status: w.status })),
    /** Active sprints I work in where my stand-up is due (stand-ups are not built yet: every active sprint of mine). */
    standup: active.filter((s) => ts.some((t) => t.sprintId === s.id && t.ownerId === ctx.me.id)).map((s) => ({ id: s.id, name: s.name })),
  };
}
export type SidebarWidgets = Awaited<ReturnType<typeof sidebarWidgets>>;

/** Meetings sidebar counts (prototype meetPanel): upcoming meetings, templates, open issues, held meetings without notes, open actions · decisions to vote. */
async function meetingBadges(ctx: Ctx, today: string) {
  const [ms, tpls, iss, acts, decs] = await Promise.all([
    db.select({ date: meetings.date, status: meetings.status, notes: meetings.notes, noteSections: meetings.noteSections, noteStatus: meetings.noteStatus }).from(meetings).where(eq(meetings.orgId, ctx.org.id)),
    db.select({ id: meetingTemplates.id }).from(meetingTemplates).where(eq(meetingTemplates.orgId, ctx.org.id)),
    db.select({ s: issues.status }).from(issues).where(eq(issues.orgId, ctx.org.id)),
    db.select({ s: actions.status }).from(actions).where(eq(actions.orgId, ctx.org.id)),
    db.select({ s: decisions.status }).from(decisions).where(eq(decisions.orgId, ctx.org.id)),
  ]);
  return {
    meetingsUpcoming: ms.filter((m) => m.date >= today).length,
    meetingTemplates: tpls.length,
    issuesOpen: iss.filter((x) => x.s === "open").length,
    notesMissing: ms.filter((m) => noteState(m, today) === "missing").length,
    actionsOpen: acts.filter((x) => x.s === "open").length,
    decisionsToVote: decs.filter((x) => x.s === "proposed").length,
  };
}
