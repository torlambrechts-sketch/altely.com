import "server-only";
import { and, desc, eq, gte } from "drizzle-orm";
import { db } from "@/db/client";
import { checkIns, events, members, people, units } from "@/db/schema";
import { getCompanyFoundation, getPlan } from "./strategy";
import { homeData, myDashboardVM } from "./homeDash";
import { checkInsPerWeek } from "@/lib/domain/overview";
import { netConfidence, statusCounts, unitKrIds } from "@/lib/domain/simple";
import type { Status } from "@/lib/domain/enums";
import type { Ctx } from "./context";

const DAY = 864e5;

/** Everything the simple app reads: the home data plus units, memberships and recent check-ins with their notes. */
async function base(ctx: Ctx) {
  const org = ctx.org.id;
  const [d, us, ms] = await Promise.all([
    homeData(ctx),
    db.select({ id: units.id, name: units.name, type: units.type, parentId: units.parentId, leadId: units.leadId, sort: units.sort }).from(units).where(eq(units.orgId, org)),
    db.select({ personId: members.personId, unitId: members.unitId, isPrimary: members.isPrimary, role: members.role }).from(members).where(eq(members.orgId, org)),
  ]);
  const since = new Date(new Date(`${d.today}T23:59:59Z`).getTime() - 70 * DAY);
  const cks = await db.select({ id: checkIns.id, targetId: checkIns.targetId, authorId: checkIns.authorId, status: checkIns.status, note: checkIns.note, next: checkIns.next, at: checkIns.createdAt, value: checkIns.value })
    .from(checkIns).where(and(eq(checkIns.orgId, org), eq(checkIns.targetType, "key_result"), gte(checkIns.createdAt, since))).orderBy(desc(checkIns.createdAt));
  const pmap = Object.fromEntries(d.ppl.map((p) => [p.id, { name: p.name, initials: p.initials, color: p.color, title: p.title }]));
  const objName = (id: string) => d.plan.objectives.find((o) => o.id === id)?.name ?? "";
  const krRow = (id: string) => {
    const k = d.krs.find((x) => x.id === id)!;
    const det = d.krDetail[id] ?? { current: 0, target: 0, unitLabel: "" };
    return { ...k, ...det, objective: objName(k.objectiveId) };
  };
  const memberIds = (unitId: string) => [...new Set(ms.filter((m) => m.unitId === unitId).map((m) => m.personId))];
  return { d, us, ms, cks, people: pmap, krRow, memberIds };
}

const weekAgo = (today: string) => new Date(new Date(`${today}T23:59:59Z`).getTime() - 7 * DAY);

/** One team (or other unit): its key results, confidence, members and check-ins this week. */
function teamSummary(b: Awaited<ReturnType<typeof base>>, unitId: string) {
  const u = b.us.find((x) => x.id === unitId)!;
  const ids = unitKrIds(b.d.krs, b.d.plan.objectives, u.parentId ? unitId : null);
  const mem = b.memberIds(unitId);
  // The team's own key results plus the ones its members own elsewhere (what the team helps with).
  const krs = b.d.krs.filter((k) => ids.includes(k.id) || (k.ownerId && mem.includes(k.ownerId)));
  const st = krs.map((k) => k.status as Status);
  return { id: u.id, name: u.name, type: u.type, leadId: u.leadId, members: mem, krs: krs.length, counts: statusCounts(st), confidence: netConfidence(st), checked: krs.filter((k) => k.checkedIn).length };
}

/** Simple app › Home (mockup WS01): four answers, check-ins by week, key result health, every team on one line. */
export async function simpleHomeVM(ctx: Ctx) {
  const [b, my] = await Promise.all([base(ctx), myDashboardVM(ctx)]);
  const { d } = b;
  const companyObjs = new Set(d.plan.objectives.filter((o) => !o.unitId).map((o) => o.id));
  const company = d.krs.filter((k) => companyObjs.has(k.objectiveId));
  const st = company.map((k) => k.status as Status);
  const counts = statusCounts(st);
  const wk = weekAgo(d.today);
  const prev = company.map((k) => (b.cks.find((c) => c.targetId === k.id && c.at < wk)?.status ?? k.status) as Status);
  const worst = [...company].filter((k) => k.status === "off_track" || k.status === "at_risk").sort((a, c) => (a.status === c.status ? a.progress - c.progress : a.status === "off_track" ? -1 : 1))[0];
  const updated = new Set(b.cks.filter((c) => c.at >= wk).map((c) => c.targetId));
  const teams = b.us.filter((u) => u.type === "team" || u.type === "department").sort((a, c) => (a.type === c.type ? a.sort - c.sort : a.type === "department" ? -1 : 1)).map((u) => teamSummary(b, u.id)).filter((t) => t.krs || t.members.length);
  return {
    today: d.today, people: b.people,
    answers: {
      onTrack: { n: counts.on, total: counts.total, confidence: netConfidence(st), change: (netConfidence(st) ?? 0) - (netConfidence(prev) ?? 0) },
      needs: { n: my.needs.length, first: my.needs[0]?.title ?? "" },
      moved: { n: updated.size, missing: d.krs.filter((k) => !k.checkedIn).length, first: my.moved[0] ?? null },
      look: worst ? b.krRow(worst.id) : null,
    },
    weeks: checkInsPerWeek(b.cks.map((c) => ({ at: c.at.toISOString().slice(0, 10), status: c.status as Status })), d.today, 8),
    counts,
    teams,
    moved: my.moved,
  };
}
export type SimpleHomeVM = Awaited<ReturnType<typeof simpleHomeVM>>;


/** Simple app › Strategy › History: every change in the organisation (strategy, plan, teams), newest first, and the foundation versions to compare. */
export async function orgHistoryVM(ctx: Ctx) {
  const [rows, plan, f, us] = await Promise.all([
    db.select({ e: events, actor: people.name, initials: people.initials, color: people.color }).from(events).leftJoin(people, eq(people.id, events.actorId)).where(eq(events.orgId, ctx.org.id)).orderBy(desc(events.createdAt)).limit(500),
    getPlan(ctx), getCompanyFoundation(ctx),
    db.select({ id: units.id, name: units.name }).from(units).where(eq(units.orgId, ctx.org.id)),
  ]);
  const ppl = await db.select({ id: people.id, name: people.name }).from(people).where(eq(people.orgId, ctx.org.id));
  const names = { ...Object.fromEntries(plan.objectives.map((o) => [o.id, o.name])), ...Object.fromEntries(plan.keyResults.map((k) => [k.id, k.name])), ...Object.fromEntries(plan.pillars.map((p) => [p.id, p.name])), ...Object.fromEntries(plan.initiatives.map((i) => [i.id, i.name])), ...Object.fromEntries(ppl.map((p) => [p.id, p.name])), ...Object.fromEntries(us.map((u) => [u.id, u.name])) };
  const list = rows.map(({ e, actor, initials, color }) => ({ id: e.id, at: e.createdAt.getTime(), actor: actor ?? "", initials: initials ?? "", color: color ?? "", actorId: e.actorId, kind: e.kind, entityType: e.entityType, name: e.note ?? names[e.entityId] ?? null, section: e.section, field: e.field, before: e.before, after: e.after, version: e.version }));
  const versions = f ? [
    { value: "current", label: ctx.t["hist.current"] ?? "Current", snapshot: { foundation: { vision: f.vision, purpose: f.purpose, mission: f.mission }, items: f.items } },
    ...(f.approvedVersion ? [{ value: String(f.approvedVersion.version), label: (ctx.t["hist.approvedVersion"] ?? "v{v}").replace("{v}", String(f.approvedVersion.version)), snapshot: f.approvedVersion.snapshot }] : []),
  ] : [];
  return { events: list, versions, names };
}
