import "server-only";
import { and, asc, desc, eq, gte } from "drizzle-orm";
import { db } from "@/db/client";
import { backlogItems, checkIns, commitments, members, standups, teamCharters, units } from "@/db/schema";
import { homeData } from "./homeDash";
import { lastWeeks, mondayOf } from "@/lib/domain/overview";
import { netConfidence, statusCounts, unitKrIds } from "@/lib/domain/simple";
import { backlogHealth, coverageRole, coverageState, keptRate, lifecycle, rhythm } from "@/lib/domain/teams";
import type { Status } from "@/lib/domain/enums";
import type { Ctx } from "./context";

/** Units, memberships and the plan, with each unit's team shape (members, supported company objectives). */
async function base(ctx: Ctx) {
  const org = ctx.org.id;
  const [d, us, ms] = await Promise.all([
    homeData(ctx),
    db.select().from(units).where(eq(units.orgId, org)).orderBy(asc(units.sort)),
    db.select({ personId: members.personId, unitId: members.unitId, role: members.role, isPrimary: members.isPrimary }).from(members).where(eq(members.orgId, org)),
  ]);
  const people = Object.fromEntries(d.ppl.map((p) => [p.id, { name: p.name, initials: p.initials, color: p.color, title: p.title }]));
  const memberIds = (id: string) => [...new Set(ms.filter((m) => m.unitId === id).map((m) => m.personId))];
  const supportsOf = (id: string) => d.plan.objectives.filter((o) => o.unitId === id && o.supportsId).map((o) => o.supportsId!);
  const teamShape = (u: (typeof us)[number]) => ({ id: u.id, leadId: u.leadId, members: memberIds(u.id), supports: supportsOf(u.id) });
  const companyObjIds = new Set(d.plan.objectives.filter((o) => !o.unitId).map((o) => o.id));
  const company = d.plan.keyResults.filter((k) => companyObjIds.has(k.objectiveId));
  const role = (u: (typeof us)[number], k: (typeof company)[number]) => coverageRole(teamShape(u), k, d.inis, d.allTasks);
  const krRow = (id: string) => {
    const k = d.krs.find((x) => x.id === id)!;
    return { ...k, ...(d.krDetail[id] ?? { current: 0, target: 0, unitLabel: "" }), objective: d.plan.objectives.find((o) => o.id === k.objectiveId)?.name ?? "" };
  };
  const top = us.find((u) => !u.parentId);
  // The units that work as teams: departments, companies and teams (not the group at the top).
  const teamUnits = us.filter((u) => u.id !== top?.id);
  return { d, us, ms, people, memberIds, company, role, krRow, top, teamUnits };
}

/** Kept share of commitments over the last four weeks, per unit. */
async function keptByUnit(ctx: Ctx, today: string) {
  const from = lastWeeks(today, 4)[0]!.start;
  const rows = await db.select({ unitId: commitments.unitId, status: commitments.status, week: commitments.week }).from(commitments).where(and(eq(commitments.orgId, ctx.org.id), gte(commitments.week, mondayOf(from))));
  const thisWeek = mondayOf(today);
  return (unitId: string) => keptRate(rows.filter((r) => r.unitId === unitId && r.week < thisWeek));
}

/** Teams › All teams (mockups WT02 and WT01): static and dynamic teams, and coverage of company key results by teams. */
export async function allTeamsVM(ctx: Ctx) {
  const b = await base(ctx);
  const { d } = b;
  const kept = await keptByUnit(ctx, d.today);
  const teams = b.teamUnits.map((u) => {
    const ids = new Set(unitKrIds(d.krs, d.plan.objectives, u.id));
    const st = d.krs.filter((k) => ids.has(k.id)).map((k) => k.status as Status);
    const roles = b.company.map((k) => b.role(u, k));
    return {
      id: u.id, name: u.name, type: u.type, kind: u.teamKind, leadId: u.leadId, sponsorId: u.sponsorId, members: b.memberIds(u.id), parent: b.us.find((x) => x.id === u.parentId)?.name ?? "",
      stage: u.stage, endsOn: u.endsOn, life: lifecycle(u.stage, u.endsOn, d.today),
      own: roles.filter((r) => r === "owner").length, helps: roles.filter((r) => r === "helps").length,
      teamKrs: ids.size, confidence: netConfidence(st), counts: statusCounts(st), kept: kept(u.id),
    };
  });
  const coverage = d.plan.objectives.filter((o) => !o.unitId).sort((a, c) => a.sort - c.sort).map((o) => ({
    id: o.id, name: o.name,
    krs: b.company.filter((k) => k.objectiveId === o.id).map((k) => {
      const roles = Object.fromEntries(b.teamUnits.map((u) => [u.id, b.role(u, k)]));
      return { id: k.id, name: k.name, status: k.status as Status, roles, state: coverageState(Object.values(roles)) };
    }),
  }));
  const states = coverage.flatMap((o) => o.krs.map((k) => k.state));
  return {
    today: d.today, people: b.people, teams, coverage,
    columns: b.teamUnits.filter((u) => b.company.some((k) => b.role(u, k))).map((u) => ({ id: u.id, name: u.name, kind: u.teamKind })),
    summary: { static: teams.filter((t) => t.kind === "static").length, dynamic: teams.filter((t) => t.kind === "dynamic").length, owned: states.filter((s) => s === "owned").length, shared: states.filter((s) => s === "shared").length, helpers: states.filter((s) => s === "helpers").length, none: states.filter((s) => s === "none").length, total: states.length },
  };
}
export type AllTeamsVM = Awaited<ReturnType<typeof allTeamsVM>>;

/** Teams › Team space (mockups WT03, WT05, WT10–WT12, HP06, HP07): one team and its part of the company strategy. */
export async function teamSpaceVM(ctx: Ctx, unitId: string) {
  const b = await base(ctx);
  const { d } = b;
  const u = b.us.find((x) => x.id === unitId);
  if (!u || u.id === b.top?.id) return null;
  const mem = b.memberIds(u.id);
  const thisWeek = mondayOf(d.today);
  const weeks = lastWeeks(d.today, 9).map((w) => mondayOf(w.end));
  const since = new Date(Date.parse(`${d.today}T00:00:00Z`) - 14 * 864e5).toISOString().slice(0, 10);
  const [charter, ups, cms, items, cks] = await Promise.all([
    db.select().from(teamCharters).where(and(eq(teamCharters.orgId, ctx.org.id), eq(teamCharters.unitId, u.id))).then((r) => r[0] ?? null),
    db.select().from(standups).where(and(eq(standups.orgId, ctx.org.id), eq(standups.unitId, u.id), gte(standups.day, since))).orderBy(desc(standups.day), desc(standups.createdAt)),
    db.select().from(commitments).where(and(eq(commitments.orgId, ctx.org.id), eq(commitments.unitId, u.id), gte(commitments.week, weeks[0]!))).orderBy(asc(commitments.createdAt)),
    db.select().from(backlogItems).where(and(eq(backlogItems.orgId, ctx.org.id), eq(backlogItems.unitId, u.id))).orderBy(asc(backlogItems.sort), asc(backlogItems.createdAt)),
    db.select({ targetId: checkIns.targetId, at: checkIns.createdAt, note: checkIns.note }).from(checkIns).where(and(eq(checkIns.orgId, ctx.org.id), eq(checkIns.targetType, "key_result"))).orderBy(desc(checkIns.createdAt)),
  ]);
  // Relation to the company strategy: the team's objectives and what each supports; company key results the team owns or helps with.
  const objs = d.plan.objectives.filter((o) => o.unitId === u.id);
  const pillarOf = (objId: string | null) => d.plan.pillars.find((p) => p.id === d.plan.objectives.find((o) => o.id === objId)?.pillarId)?.name ?? "";
  const strategy = {
    objectives: objs.map((o) => ({ id: o.id, name: o.name, supports: o.supportsId ? d.plan.objectives.find((x) => x.id === o.supportsId)?.name ?? "" : "", supportsId: o.supportsId, pillar: pillarOf(o.supportsId ?? o.id) })),
    company: b.company.map((k) => ({ k, r: b.role(u, k) })).filter((x) => x.r).map(({ k, r }) => ({ ...b.krRow(k.id), role: r!, pillar: pillarOf(k.objectiveId) })),
  };
  const pillars = [...new Set([...strategy.objectives.map((o) => o.pillar), ...strategy.company.map((k) => k.pillar)].filter(Boolean))];
  const own = unitKrIds(d.krs, d.plan.objectives, u.id).map(b.krRow);
  const all = [...own, ...strategy.company.filter((k) => !own.some((o) => o.id === k.id))];
  const lastNote = (id: string) => cks.find((c) => c.targetId === id);
  const st = all.map((k) => k.status as Status);
  const krName = (id: string | null) => (id ? d.plan.keyResults.find((k) => k.id === id)?.name ?? "" : "");
  const week = cms.filter((c) => c.week === thisWeek);
  return {
    today: d.today, people: b.people, thisWeek,
    team: { id: u.id, name: u.name, type: u.type, kind: u.teamKind, leadId: u.leadId, sponsorId: u.sponsorId, startsOn: u.startsOn, endsOn: u.endsOn, stage: u.stage, mission: u.mission, parent: b.us.find((x) => x.id === u.parentId)?.name ?? "", life: lifecycle(u.stage, u.endsOn, d.today) },
    members: mem.map((id) => ({ id, lead: id === u.leadId, owned: all.filter((k) => k.ownerId === id).length, due: all.filter((k) => k.ownerId === id && !k.checkedIn).length, posted: ups.some((s) => s.personId === id && s.day === d.today), home: b.ms.find((m) => m.personId === id && m.isPrimary)?.unitId === u.id ? null : b.us.find((x) => x.id === b.ms.find((m) => m.personId === id && m.isPrimary)?.unitId)?.name ?? null })),
    strategy, pillars,
    krs: all.map((k) => ({ ...k, mine: own.some((o) => o.id === k.id), role: strategy.company.find((c) => c.id === k.id)?.role ?? null, last: lastNote(k.id)?.note ?? "", lastAt: lastNote(k.id)?.at.toISOString().slice(0, 10) ?? null })),
    stats: { krs: own.length, confidence: netConfidence(st), counts: statusCounts(st), checked: all.filter((k) => k.checkedIn).length, total: all.length, kept: keptRate(cms.filter((c) => c.week < thisWeek && c.week >= weeks[weeks.length - 5]!)) },
    standups: ups.map((s) => ({ id: s.id, personId: s.personId, day: s.day, done: s.done, next: s.next, blocked: s.blocked, kr: krName(s.keyResultId), krId: s.keyResultId })),
    commitments: week.map((c) => ({ id: c.id, name: c.name, ownerId: c.ownerId, status: c.status, kr: krName(c.keyResultId), krId: c.keyResultId, note: c.note })),
    rhythm: rhythm(cms, weeks.slice(0, -1)),
    backlog: items.map((i) => ({ id: i.id, name: i.name, ownerId: i.ownerId, lane: i.lane, kr: krName(i.keyResultId), krId: i.keyResultId })),
    backlogHealth: backlogHealth(items),
    charter: charter ? { id: charter.id, purpose: charter.purpose, norms: charter.norms, decisions: charter.decisions, rituals: charter.rituals, signedBy: charter.signedBy } : null,
    krOptions: all.map((k) => ({ value: k.id, label: k.name })),
    memberOptions: mem.map((id) => ({ value: id, label: b.people[id]?.name ?? "" })),
    isMember: mem.includes(ctx.me.id), meId: ctx.me.id,
  };
}
export type TeamSpaceVM = NonNullable<Awaited<ReturnType<typeof teamSpaceVM>>>;
