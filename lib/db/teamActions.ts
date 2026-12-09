"use server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { backlogItems, commitments, members, standups, teamCharters, units } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { signUndo } from "./undoToken";
import { writeWithEvents, type TableName, type UndoOp } from "./writeWithEvents";
import { canWorkInTeam } from "@/lib/domain/permissions";
import { BACKLOG_LANES, COMMITMENT_STATUSES } from "@/lib/domain/enums";
import { asOfDate } from "@/lib/domain/heatmap";
import { mondayOf } from "@/lib/domain/overview";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

// Simple app › Teams writes: every write goes through writeWithEvents (events + undo) and returns a toast with Undo.
const done = (ctx: Ctx, key: string, vars: Record<string, string | number>, undo: UndoOp[] = []): Result =>
  ({ ok: true, message: fill(ctx.t[key] ?? key, vars), undo: undo.length ? signUndo({ kind: "ops", ops: undo }) : undefined });
const fail = (ctx: Ctx, key: string): Result => ({ ok: false, message: ctx.t[key] ?? key });
const text = z.string().trim();

/** The team (in this org) and whether the person may write in it. */
async function team(slug: string, unitId: string) {
  const ctx = await getCtx(slug);
  const [u] = await db.select({ id: units.id }).from(units).where(and(eq(units.orgId, ctx.org.id), eq(units.id, unitId)));
  if (!u) return { ctx, ok: false as const };
  const [m] = await db.select({ id: members.id }).from(members).where(and(eq(members.orgId, ctx.org.id), eq(members.unitId, unitId), eq(members.personId, ctx.me.id)));
  return { ctx, ok: canWorkInTeam(ctx.actor, unitId, !!m) };
}
/** A row of a team table, checked to belong to this org and team. */
async function rowOf(ctx: Ctx, table: "standups" | "commitments" | "backlogItems", rowId: string) {
  const t = { standups, commitments, backlogItems }[table];
  const [r] = await db.select().from(t).where(and(eq(t.orgId, ctx.org.id), eq(t.id, rowId)));
  return r as { unitId: string; name?: string } | undefined;
}

const Standup = z.object({ done: text, next: text, blocked: text.default(""), keyResultId: z.string().nullable().default(null) });
export async function postStandup(slug: string, unitId: string, input: z.input<typeof Standup>): Promise<Result> {
  const { ctx, ok } = await team(slug, unitId);
  if (!ok) return fail(ctx, "err.notAllowed");
  const v = Standup.safeParse(input);
  if (!v.success || (!v.data.done && !v.data.next)) return fail(ctx, "tm.err.standup");
  const r = await writeWithEvents.insert(ctx, "standups", { ...v.data, unitId, personId: ctx.me.id, day: asOfDate(ctx.org.settings) }, { section: "standup", unitId });
  return done(ctx, "tm.toast.standup", {}, r.undo);
}

const Commitment = z.object({ name: text.min(1), ownerId: z.string().nullable(), keyResultId: z.string().nullable().default(null) });
export async function addCommitment(slug: string, unitId: string, input: z.input<typeof Commitment>): Promise<Result> {
  const { ctx, ok } = await team(slug, unitId);
  if (!ok) return fail(ctx, "err.notAllowed");
  const v = Commitment.safeParse(input);
  if (!v.success) return fail(ctx, "err.nameRequired");
  const r = await writeWithEvents.insert(ctx, "commitments", { ...v.data, unitId, week: mondayOf(asOfDate(ctx.org.settings)), status: "open" }, { section: "commitments", unitId });
  return done(ctx, "plan.toast.added", { name: v.data.name }, r.undo);
}
export async function setCommitmentStatus(slug: string, rowId: string, status: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const row = await rowOf(ctx, "commitments", rowId);
  const s = z.enum(COMMITMENT_STATUSES).safeParse(status);
  if (!row || !s.success) return fail(ctx, "err.invalid");
  if (!(await team(slug, row.unitId)).ok) return fail(ctx, "err.notAllowed");
  return done(ctx, "tm.toast.status", { name: row.name ?? "", s: ctx.t[`tm.cs.${s.data}`] ?? s.data }, await writeWithEvents.update(ctx, "commitments", rowId, { status: s.data }, { section: "commitments", unitId: row.unitId }));
}

const Item = z.object({ name: text.min(1), ownerId: z.string().nullable(), keyResultId: z.string().nullable().default(null), lane: z.enum(BACKLOG_LANES).default("later") });
export async function addBacklogItem(slug: string, unitId: string, input: z.input<typeof Item>): Promise<Result> {
  const { ctx, ok } = await team(slug, unitId);
  if (!ok) return fail(ctx, "err.notAllowed");
  const v = Item.safeParse(input);
  if (!v.success) return fail(ctx, "err.nameRequired");
  const r = await writeWithEvents.insert(ctx, "backlogItems", { ...v.data, unitId }, { section: "backlog", unitId });
  return done(ctx, "plan.toast.added", { name: v.data.name }, r.undo);
}
export async function moveBacklogItem(slug: string, rowId: string, lane: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const row = await rowOf(ctx, "backlogItems", rowId);
  const l = z.enum(BACKLOG_LANES).safeParse(lane);
  if (!row || !l.success) return fail(ctx, "err.invalid");
  if (!(await team(slug, row.unitId)).ok) return fail(ctx, "err.notAllowed");
  return done(ctx, "tm.toast.moved", { name: row.name ?? "", lane: ctx.t[`tm.lane.${l.data}`] ?? l.data }, await writeWithEvents.update(ctx, "backlogItems", rowId, { lane: l.data }, { section: "backlog", unitId: row.unitId }));
}

/** Delete a standup answer, a commitment or a backlog item (with a confirm in the page). */
export async function deleteTeamRow(slug: string, table: "standups" | "commitments" | "backlogItems", rowId: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const t = z.enum(["standups", "commitments", "backlogItems"]).safeParse(table);
  const row = t.success ? await rowOf(ctx, t.data, rowId) : undefined;
  if (!t.success || !row) return fail(ctx, "err.invalid");
  if (!(await team(slug, row.unitId)).ok) return fail(ctx, "err.notAllowed");
  return done(ctx, "plan.toast.deleted", { name: row.name ?? "" }, await writeWithEvents.remove(ctx, t.data as TableName, rowId, [], { unitId: row.unitId }));
}

const Charter = z.object({ purpose: text, norms: z.array(text.min(1)), decisions: z.array(z.object({ what: text.min(1), who: text.min(1) })), rituals: z.array(z.object({ name: text.min(1), what: text, when: text })) }).partial();
export async function saveCharter(slug: string, unitId: string, input: z.input<typeof Charter>): Promise<Result> {
  const { ctx, ok } = await team(slug, unitId);
  if (!ok) return fail(ctx, "err.notAllowed");
  const v = Charter.safeParse(input);
  if (!v.success) return fail(ctx, "err.invalid");
  const [c] = await db.select().from(teamCharters).where(and(eq(teamCharters.orgId, ctx.org.id), eq(teamCharters.unitId, unitId)));
  // A change to the charter asks everyone to sign again.
  const patch = { ...v.data, signedBy: [] as string[] };
  if (c) return done(ctx, "tm.toast.charter", {}, await writeWithEvents.update(ctx, "teamCharters", c.id, patch, { section: "charter", unitId }));
  const r = await writeWithEvents.insert(ctx, "teamCharters", { unitId, purpose: "", norms: [], decisions: [], rituals: [], ...patch }, { section: "charter", unitId });
  return done(ctx, "tm.toast.charter", {}, r.undo);
}
export async function signCharter(slug: string, unitId: string): Promise<Result> {
  const { ctx, ok } = await team(slug, unitId);
  if (!ok) return fail(ctx, "err.notAllowed");
  const [c] = await db.select().from(teamCharters).where(and(eq(teamCharters.orgId, ctx.org.id), eq(teamCharters.unitId, unitId)));
  if (!c) return fail(ctx, "err.invalid");
  if (c.signedBy.includes(ctx.me.id)) return done(ctx, "tm.toast.signed", {});
  return done(ctx, "tm.toast.signed", {}, await writeWithEvents.update(ctx, "teamCharters", c.id, { signedBy: [...c.signedBy, ctx.me.id] }, { section: "charter", unitId }));
}
