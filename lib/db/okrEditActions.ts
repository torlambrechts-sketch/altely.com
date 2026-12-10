"use server";
import { and, eq, inArray, max } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { objectives, keyResults, krContributors, checkIns, followUps, units, people, pillars } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { signUndo } from "./undoToken";
import { writeWithEvents, type UndoOp } from "./writeWithEvents";
import { canCreateObjective, canEditObjective, cleanContributors, contributorDiff } from "@/lib/domain/okrEdit";
import { KR_FORMATS } from "@/lib/domain/enums";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";
import { objectiveOpen, periodForNew } from "./periods";

const id = z.string().min(1);
const optId = z.string().nullable().transform((v) => v || null);
const ObjectiveInput = z.object({ unitId: id, title: z.string().trim().min(1).max(120), ownerId: optId, supportsKrId: optId, pillarId: optId, periodId: optId.optional() });
const KrInput = z.object({
  title: z.string().trim().min(1).max(120), ownerId: optId, contributorIds: z.array(id).max(20).default([]),
  format: z.enum(KR_FORMATS), startValue: z.coerce.number().finite(), target: z.coerce.number().finite(),
}).refine((v) => v.target !== v.startValue, { path: ["target"] });

const tr = (ctx: Ctx) => (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
const inOrg = async <T extends typeof units | typeof people | typeof pillars | typeof keyResults>(ctx: Ctx, table: T, rowId: string | null) =>
  !rowId || (await db.select({ id: table.id }).from(table as typeof units).where(and(eq((table as typeof units).orgId, ctx.org.id), eq((table as typeof units).id, rowId)))).length > 0;
const getObjective = async (ctx: Ctx, objId: string) => (await db.select().from(objectives).where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.id, objId))))[0];
const getKr = async (ctx: Ctx, krId: string) => (await db.select().from(keyResults).where(and(eq(keyResults.orgId, ctx.org.id), eq(keyResults.id, krId))))[0];

/** Objectives that support these key results lose the link when they go (set null); undo puts it back. */
async function supportLinks(ctx: Ctx, krIds: string[]): Promise<UndoOp[]> {
  if (!krIds.length) return [];
  const rows = await db.select({ id: objectives.id, supportsKrId: objectives.supportsKrId }).from(objectives).where(and(eq(objectives.orgId, ctx.org.id), inArray(objectives.supportsKrId, krIds)));
  return rows.map((r) => ({ op: "update" as const, table: "objectives" as const, id: r.id, values: { supportsKrId: r.supportsKrId } }));
}
async function krChildren(ctx: Ctx, krIds: string[]) {
  if (!krIds.length) return [];
  const org = ctx.org.id;
  const [cs, cis, fus] = await Promise.all([
    db.select().from(krContributors).where(and(eq(krContributors.orgId, org), inArray(krContributors.keyResultId, krIds))),
    db.select().from(checkIns).where(and(eq(checkIns.orgId, org), inArray(checkIns.keyResultId, krIds))),
    db.select().from(followUps).where(and(eq(followUps.orgId, org), inArray(followUps.keyResultId, krIds))),
  ]);
  return [{ table: "krContributors" as const, rows: cs }, { table: "checkIns" as const, rows: cis }, { table: "followUps" as const, rows: fus }];
}

/** A new objective in a unit. Admins and the unit's leads. */
export async function createObjective(slug: string, input: z.input<typeof ObjectiveInput>): Promise<Result & { id?: string }> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const v = ObjectiveInput.safeParse(input);
  if (!v.success) return { ok: false, message: t("okrEdit.err.title") };
  if (!canCreateObjective(ctx.actor, v.data.unitId)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (!(await inOrg(ctx, units, v.data.unitId)) || !(await inOrg(ctx, people, v.data.ownerId)) || !(await inOrg(ctx, keyResults, v.data.supportsKrId)) || !(await inOrg(ctx, pillars, v.data.pillarId))) return { ok: false, message: t("okrEdit.err.invalid") };
  const periodId = await periodForNew(ctx, v.data.periodId);
  if (periodId === false) return { ok: false, message: t("period.err.closed") };
  const [m] = await db.select({ n: max(objectives.sort) }).from(objectives).where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.unitId, v.data.unitId)));
  const r = await writeWithEvents.insert(ctx, "objectives", { ...v.data, periodId, sort: (m?.n ?? 0) + 1 }, { section: "okrs", unitId: v.data.unitId });
  return { ok: true, id: r.id, message: t("okrEdit.toast.objAdded", { title: v.data.title }), undo: signUndo({ kind: "ops", ops: r.undo }) };
}

/** Change an objective's title, owner, what it supports and its pillar (not its unit). */
export async function updateObjective(slug: string, objId: string, input: z.input<typeof ObjectiveInput>): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const v = ObjectiveInput.safeParse(input);
  if (!v.success) return { ok: false, message: t("okrEdit.err.title") };
  const o = await getObjective(ctx, objId);
  if (!o) return { ok: false, message: t("checkin.err.notFound") };
  if (!canEditObjective(ctx.actor, o)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (!(await objectiveOpen(ctx, o.id))) return { ok: false, message: t("period.err.closed") };
  if (!(await inOrg(ctx, people, v.data.ownerId)) || !(await inOrg(ctx, keyResults, v.data.supportsKrId)) || !(await inOrg(ctx, pillars, v.data.pillarId))) return { ok: false, message: t("okrEdit.err.invalid") };
  const ops = await writeWithEvents.update(ctx, "objectives", objId, { title: v.data.title, ownerId: v.data.ownerId, supportsKrId: v.data.supportsKrId, pillarId: v.data.pillarId }, { section: "okrs" });
  return { ok: true, message: t("okrEdit.toast.saved", { title: v.data.title }), undo: signUndo({ kind: "ops", ops }) };
}

/** Delete an objective with its key results, their check-ins, contributors and follow-ups. Undo brings all of it back. */
export async function deleteObjective(slug: string, objId: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const o = await getObjective(ctx, objId);
  if (!o) return { ok: false, message: t("checkin.err.notFound") };
  if (!canEditObjective(ctx.actor, o)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (!(await objectiveOpen(ctx, o.id))) return { ok: false, message: t("period.err.closed") };
  const ks = await db.select().from(keyResults).where(and(eq(keyResults.orgId, ctx.org.id), eq(keyResults.objectiveId, objId)));
  const krIds = ks.map((k) => k.id);
  const links = await supportLinks(ctx, krIds);
  const children = await krChildren(ctx, krIds);
  const ops = await writeWithEvents.remove(ctx, "objectives", objId, [{ table: "keyResults", rows: ks }, ...children], { section: "okrs" });
  return { ok: true, message: t("okrEdit.toast.deleted", { title: o.title }), undo: signUndo({ kind: "ops", ops: [...ops, ...links] }) };
}

/** A new key result under an objective. Whoever may edit the objective. */
export async function createKr(slug: string, objId: string, input: z.input<typeof KrInput>): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const v = KrInput.safeParse(input);
  if (!v.success) return { ok: false, message: t(v.error.issues.some((i) => i.path[0] === "target") ? "okrEdit.err.target" : "okrEdit.err.title") };
  const o = await getObjective(ctx, objId);
  if (!o) return { ok: false, message: t("checkin.err.notFound") };
  if (!canEditObjective(ctx.actor, o)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (!(await objectiveOpen(ctx, o.id))) return { ok: false, message: t("period.err.closed") };
  const contributors = cleanContributors(v.data.contributorIds, v.data.ownerId);
  for (const pid of [v.data.ownerId, ...contributors]) if (!(await inOrg(ctx, people, pid))) return { ok: false, message: t("okrEdit.err.invalid") };
  const [m] = await db.select({ n: max(keyResults.sort) }).from(keyResults).where(and(eq(keyResults.orgId, ctx.org.id), eq(keyResults.objectiveId, objId)));
  const { title, ownerId, format, startValue, target } = v.data;
  const kr = { title, ownerId, format, startValue, target };
  const r = await writeWithEvents.insert(ctx, "keyResults", { ...kr, objectiveId: objId, unitId: o.unitId, sort: (m?.n ?? 0) + 1 }, { section: "okrs", unitId: o.unitId });
  for (const pid of contributors) await writeWithEvents.insert(ctx, "krContributors", { keyResultId: r.id, personId: pid }, { section: "okrs", unitId: o.unitId });
  // Deleting the key result takes its contributors with it.
  return { ok: true, message: t("okrEdit.toast.krAdded", { title: kr.title }), undo: signUndo({ kind: "ops", ops: r.undo }) };
}

/** Change a key result: title, owner, contributors, format, start and target. Check-ins stay; progress follows. */
export async function updateKr(slug: string, krId: string, input: z.input<typeof KrInput>): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const v = KrInput.safeParse(input);
  if (!v.success) return { ok: false, message: t(v.error.issues.some((i) => i.path[0] === "target") ? "okrEdit.err.target" : "okrEdit.err.title") };
  const k = await getKr(ctx, krId);
  if (!k) return { ok: false, message: t("checkin.err.notFound") };
  const o = await getObjective(ctx, k.objectiveId);
  if (!o || !canEditObjective(ctx.actor, o)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (!(await objectiveOpen(ctx, o.id))) return { ok: false, message: t("period.err.closed") };
  const contributors = cleanContributors(v.data.contributorIds, v.data.ownerId);
  for (const pid of [v.data.ownerId, ...contributors]) if (!(await inOrg(ctx, people, pid))) return { ok: false, message: t("okrEdit.err.invalid") };
  const { title, ownerId, format, startValue, target } = v.data;
  const patch = { title, ownerId, format, startValue, target };
  const meta = { section: "okrs", unitId: k.unitId };
  const ops: UndoOp[] = await writeWithEvents.update(ctx, "keyResults", krId, patch, meta);
  const current = await db.select().from(krContributors).where(and(eq(krContributors.orgId, ctx.org.id), eq(krContributors.keyResultId, krId)));
  const diff = contributorDiff(current.map((c) => c.personId), contributors);
  for (const c of current.filter((c) => diff.remove.includes(c.personId))) ops.push(...(await writeWithEvents.remove(ctx, "krContributors", c.id, [], meta)));
  for (const pid of diff.add) ops.push(...(await writeWithEvents.insert(ctx, "krContributors", { keyResultId: krId, personId: pid }, meta)).undo);
  return { ok: true, message: t("okrEdit.toast.saved", { title: patch.title }), undo: signUndo({ kind: "ops", ops }) };
}

/** Delete a key result with its check-ins, contributors and follow-ups. Undo brings all of it back. */
export async function deleteKr(slug: string, krId: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const k = await getKr(ctx, krId);
  if (!k) return { ok: false, message: t("checkin.err.notFound") };
  const o = await getObjective(ctx, k.objectiveId);
  if (!o || !canEditObjective(ctx.actor, o)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (!(await objectiveOpen(ctx, o.id))) return { ok: false, message: t("period.err.closed") };
  const links = await supportLinks(ctx, [krId]);
  const ops = await writeWithEvents.remove(ctx, "keyResults", krId, await krChildren(ctx, [krId]), { section: "okrs" });
  return { ok: true, message: t("okrEdit.toast.deleted", { title: k.title }), undo: signUndo({ kind: "ops", ops: [...ops, ...links] }) };
}
