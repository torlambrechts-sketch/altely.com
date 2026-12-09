import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { events, workspaceUpdates, sprints, pillars, objectives, keyResults, initiatives, foundations, foundationItems, units, people, members, goals, comments, shoutouts, templates, tasks, decisions, meetings, meetingTemplates, actions, issues, risks, committees, boardPacks, investorUpdates, workspaces, allocations, dataSources, kpis, checkIns, pulseResponses, retrospectives, dependencies , teamCharters, standups, commitments, backlogItems } from "@/db/schema";
import { diffFields } from "@/lib/domain/planVersion";
import type { Ctx } from "./context";

/** Tables that writes (and undo) may touch, by name. */
export const TABLES = { pillars, objectives, keyResults, initiatives, foundations, foundationItems, units, people, members, goals, comments, shoutouts, templates, tasks, decisions, meetings, meetingTemplates, actions, issues, risks, committees, boardPacks, investorUpdates, workspaces, allocations, dataSources, kpis, checkIns, pulseResponses, retrospectives, workspaceUpdates, sprints, dependencies, teamCharters, standups, commitments, backlogItems } as const;
export type TableName = keyof typeof TABLES;
const ENTITY: Record<TableName, string> = {
  pillars: "pillar", objectives: "objective", keyResults: "key_result", initiatives: "initiative",
  foundations: "foundation", foundationItems: "foundation_item", units: "unit", people: "person", members: "member", goals: "goal", comments: "comment", shoutouts: "shoutout", templates: "template", tasks: "task", decisions: "decision", meetings: "meeting", meetingTemplates: "meeting_template", actions: "action", issues: "issue", risks: "risk", committees: "committee", boardPacks: "board_pack", investorUpdates: "investor_update", workspaces: "workspace", allocations: "allocation", dataSources: "data_source", kpis: "kpi", checkIns: "check_in", pulseResponses: "pulse_response", retrospectives: "retrospective", workspaceUpdates: "workspace_update", sprints: "sprint", dependencies: "dependency",
  teamCharters: "team_charter", standups: "standup", commitments: "commitment", backlogItems: "backlog_item",
};

export type Meta = { section?: string; unitId?: string | null };
const label = (r: Record<string, unknown>) => ((r.name ?? r.key ?? null) as string | null);

/** How to reverse a write. */
export type UndoOp =
  | { op: "insert"; table: TableName; rows: Record<string, unknown>[] }
  | { op: "update"; table: TableName; id: string; values: Record<string, unknown> }
  | { op: "delete"; table: TableName; id: string };

type Row = Record<string, unknown> & { id: string };
// Drizzle's per-table types differ; this module treats them uniformly.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const T = (name: TableName) => TABLES[name] as any;
const revive = (r: Record<string, unknown>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, /At$/.test(k) && v != null ? new Date(v as string) : v]));

async function log(ctx: Ctx, rows: (typeof events.$inferInsert)[]) {
  if (rows.length) await db.insert(events).values(rows);
}

async function getRow(ctx: Ctx, table: TableName, id: string): Promise<Row | undefined> {
  const t = T(table);
  const [r] = await db.select().from(t).where(and(eq(t.orgId, ctx.org.id), eq(t.id, id)));
  return r as Row | undefined;
}

/** The single way to change strategy tables: write, diff before/after, append events rows, return the undo. */
export const writeWithEvents = {
  async update(ctx: Ctx, table: TableName, id: string, patch: Record<string, unknown>, meta: Meta = {}): Promise<UndoOp[]> {
    const before = await getRow(ctx, table, id);
    if (!before) throw new Error("Not found");
    const changes = diffFields(before, patch);
    if (!changes.length) return [];
    const t = T(table);
    await db.update(t).set({ ...patch, updatedAt: new Date() }).where(and(eq(t.orgId, ctx.org.id), eq(t.id, id)));
    await log(ctx, changes.map((c) => ({ orgId: ctx.org.id, entityType: ENTITY[table], entityId: id, unitId: meta.unitId ?? (before.unitId as string) ?? null, actorId: ctx.me.id, kind: "edited" as const, section: meta.section ?? null, field: c.field, before: c.before, after: c.after, note: label(before) })));
    return [{ op: "update", table, id, values: Object.fromEntries(changes.map((c) => [c.field, c.before])) }];
  },

  async insert(ctx: Ctx, table: TableName, values: Record<string, unknown>, meta: Meta = {}): Promise<{ id: string; undo: UndoOp[] }> {
    const [row] = (await db.insert(T(table)).values({ ...values, orgId: ctx.org.id, createdBy: ctx.me.id }).returning()) as Row[];
    await log(ctx, [{ orgId: ctx.org.id, entityType: ENTITY[table], entityId: row!.id, unitId: meta.unitId ?? (row!.unitId as string) ?? null, actorId: ctx.me.id, kind: "added", section: meta.section ?? null, after: label(row!), note: label(row!) }]);
    return { id: row!.id, undo: [{ op: "delete", table, id: row!.id }] };
  },

  /** Delete a row; `cascade` lists dependent rows (deleted by the database) so undo can bring them back. */
  async remove(ctx: Ctx, table: TableName, id: string, cascade: { table: TableName; rows: Row[] }[] = [], meta: Meta = {}): Promise<UndoOp[]> {
    const before = await getRow(ctx, table, id);
    if (!before) return [];
    const t = T(table);
    await db.delete(t).where(and(eq(t.orgId, ctx.org.id), eq(t.id, id)));
    await log(ctx, [{ orgId: ctx.org.id, entityType: ENTITY[table], entityId: id, unitId: meta.unitId ?? (before.unitId as string) ?? null, actorId: ctx.me.id, kind: "removed", section: meta.section ?? null, before: label(before), note: label(before) }]);
    return [{ op: "insert", table, rows: [before] }, ...cascade.filter((c) => c.rows.length).map((c) => ({ op: "insert" as const, table: c.table, rows: c.rows }))];
  },

  /** Reverse a list of undo ops (in order), logging the reversal. */
  async undo(ctx: Ctx, ops: UndoOp[]) {
    for (const o of ops) {
      const t = T(o.table);
      if (o.op === "insert") await db.insert(t).values(o.rows.map((r) => ({ ...revive(r), orgId: ctx.org.id })));
      if (o.op === "delete") await db.delete(t).where(and(eq(t.orgId, ctx.org.id), eq(t.id, o.id)));
      if (o.op === "update") await writeWithEvents.update(ctx, o.table, o.id, revive(o.values), { section: "undo" });
    }
  },
};
