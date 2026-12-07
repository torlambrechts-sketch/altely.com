import "server-only";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { workspaces, sprints, tasks, kpis, workspaceUpdates, allocations } from "@/db/schema";
import { getPlan } from "./strategy";
import { getPeople, getUnits } from "./queries";
import { asOfDate } from "@/lib/domain/heatmap";
import { kpiStatus, initiativeTone } from "@/lib/domain/progress";
import { sprintDay, sprintPoints, sprintHealth } from "@/lib/domain/myWork";
import type { Status } from "@/lib/domain/enums";
import type { Ctx } from "./context";

export type LinkChip = { key: string; type: "key_result" | "initiative" | "kpi"; name: string; status: Status };

/** Strategy links (item keys) as chips with their current status (prototype linkObj / linkChips). */
async function linkResolver(ctx: Ctx) {
  const [plan, ks] = await Promise.all([getPlan(ctx), db.select().from(kpis).where(eq(kpis.orgId, ctx.org.id))]);
  return (keys: string[]): LinkChip[] => keys.map((key) => {
    const [type, id] = key.split(":") as [LinkChip["type"], string];
    if (type === "key_result") { const k = plan.keyResults.find((x) => x.id === id); return k ? { key, type, name: k.name, status: k.status } : null; }
    if (type === "initiative") { const i = plan.initiatives.find((x) => x.id === id); return i ? { key, type, name: i.name, status: initiativeTone(i.status) } : null; }
    const m = ks.find((x) => x.id === id); return m ? { key, type, name: m.name, status: kpiStatus(m) } : null;
  }).filter((x): x is LinkChip => !!x);
}
const people = async (ctx: Ctx) => Object.fromEntries((await getPeople(ctx.org.id)).map((p) => [p.id, { name: p.name, initials: p.initials, color: p.color }]));

/** Work › Sprints (prototype vSprints, spCard, ov sprints): each sprint with team, type, day, points, health, members and strategy links. */
export async function sprintsVM(ctx: Ctx) {
  const [sps, ts, ws, units, links, ppl] = await Promise.all([
    db.select().from(sprints).where(eq(sprints.orgId, ctx.org.id)).orderBy(asc(sprints.start)),
    db.select({ sprintId: tasks.sprintId, ownerId: tasks.ownerId, status: tasks.status, estimate: tasks.estimate, due: tasks.due, id: tasks.id, name: tasks.name }).from(tasks).where(eq(tasks.orgId, ctx.org.id)),
    db.select({ id: workspaces.id, name: workspaces.name }).from(workspaces).where(eq(workspaces.orgId, ctx.org.id)),
    getUnits(ctx.org.id), linkResolver(ctx), people(ctx),
  ]);
  const today = asOfDate(ctx.org.settings);
  return {
    today, people: ppl, workspaces: ws, units: units.filter((u) => u.type === "team" || u.type === "department").map((u) => ({ id: u.id, name: u.name })),
    sprints: sps.map((s) => {
      const mine = ts.filter((t) => t.sprintId === s.id);
      const points = sprintPoints(mine), day = sprintDay(s.start, s.end, today);
      const members = [...new Set(mine.map((t) => t.ownerId).filter((x): x is string => !!x))];
      const unit = units.find((u) => u.id === s.unitId);
      return { id: s.id, name: s.name, goal: s.goal, status: s.status, start: s.start, end: s.end, team: unit?.name ?? (members[0] ? ppl[members[0]]?.name ?? "" : ""), type: unit ? "team" : "individual",
        workspace: ws.find((w) => w.id === s.workspaceId)?.name ?? "", points, day, health: s.status === "active" ? sprintHealth(points, day) : null, members, links: links(s.links),
        overdue: mine.filter((t) => t.status !== "done" && t.due && t.due < today).map((t) => ({ id: t.id, name: t.name, due: t.due!, ownerId: t.ownerId })),
        review: mine.filter((t) => t.status === "in_review").map((t) => ({ id: t.id, name: t.name, ownerId: t.ownerId })) };
    }),
  };
}
export type SprintsVM = Awaited<ReturnType<typeof sprintsVM>>;

/** Work › Workspaces (prototype vWorkspaces, wsCard, ov workspaces): progress, next milestone, active sprint, last update, members and links. */
export async function workspacesVM(ctx: Ctx) {
  const [wss, ts, sps, ups, al, links, ppl] = await Promise.all([
    db.select().from(workspaces).where(eq(workspaces.orgId, ctx.org.id)).orderBy(asc(workspaces.rank)),
    db.select({ workspaceId: tasks.workspaceId, ownerId: tasks.ownerId, status: tasks.status, due: tasks.due, id: tasks.id, name: tasks.name }).from(tasks).where(eq(tasks.orgId, ctx.org.id)),
    db.select().from(sprints).where(eq(sprints.orgId, ctx.org.id)),
    db.select().from(workspaceUpdates).where(eq(workspaceUpdates.orgId, ctx.org.id)).orderBy(desc(workspaceUpdates.date)),
    db.select({ workspaceId: allocations.workspaceId, personId: allocations.personId }).from(allocations).where(eq(allocations.orgId, ctx.org.id)),
    linkResolver(ctx), people(ctx),
  ]);
  const today = asOfDate(ctx.org.settings);
  return {
    today, people: ppl,
    workspaces: wss.map((w) => {
      const mine = ts.filter((t) => t.workspaceId === w.id);
      const done = mine.filter((t) => t.status === "done").length;
      const members = [...new Set([w.ownerId, ...mine.map((t) => t.ownerId), ...al.filter((a) => a.workspaceId === w.id).map((a) => a.personId)].filter((x): x is string => !!x))];
      const up = ups.find((u) => u.workspaceId === w.id);
      return { id: w.id, name: w.name, code: w.code, ownerId: w.ownerId, status: w.status, start: w.start, end: w.end, purpose: w.purpose, type: w.type, stage: w.stage,
        items: mine.length, done, progress: mine.length ? Math.round((done / mine.length) * 100) : 0, members, links: links(w.links),
        milestones: w.milestones, next: [...w.milestones].sort((a, b) => a.date.localeCompare(b.date)).find((m) => !m.done) ?? null,
        sprint: sps.find((s) => s.workspaceId === w.id && s.status === "active")?.name ?? null,
        lastUpdate: up ? { date: up.date, authorId: up.authorId, summary: up.summary } : null,
        overdue: mine.filter((t) => t.status !== "done" && t.due && t.due < today).map((t) => ({ id: t.id, name: t.name, due: t.due!, ownerId: t.ownerId })), gate: w.gate };
    }),
  };
}
export type WorkspacesVM = Awaited<ReturnType<typeof workspacesVM>>;
