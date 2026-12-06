"use server";
import { signUndo } from "./undoToken";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { risks, boardPacks, investorUpdates, committees, templates, meetings } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { writeWithEvents, type UndoOp } from "./writeWithEvents";
import { fill } from "@/lib/domain/format";
import { RISK_CATEGORIES, PACK_SECTIONS, type PackSection } from "@/lib/domain/enums";
import type { PackSectionRow } from "@/db/schema";
import type { Result } from "./actions";
import { canEditGovernance } from "@/lib/domain/permissions";

const done = (ctx: Ctx, key: string, vars: Record<string, string | number>, undo: UndoOp[] = []): Result =>
  ({ ok: true, message: fill(ctx.t[key] ?? key, vars), undo: undo.length ? signUndo({ kind: "ops", ops: undo }) : undefined });
const fail = (ctx: Ctx, key: string): Result => ({ ok: false, message: ctx.t[key] ?? key });
const today = () => new Date().toISOString().slice(0, 10);
const level = z.coerce.number().int().min(1).max(5);
const canEdit = (ctx: Ctx) => canEditGovernance(ctx.actor);

async function row<T extends typeof risks | typeof boardPacks | typeof investorUpdates | typeof committees>(ctx: Ctx, table: T, id: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const t = table as any;
  const [r] = await db.select().from(t).where(and(eq(t.orgId, ctx.org.id), eq(t.id, id)));
  return r as T["$inferSelect"] | undefined;
}

/* Risks */
const RiskInput = z.object({ name: z.string().trim().min(1), category: z.enum(RISK_CATEGORIES), ownerId: z.string().nullable(), likelihood: level, impact: level, mitigation: z.string().trim().default("") });
export async function addRisk(slug: string, input: z.input<typeof RiskInput>): Promise<Result> {
  const ctx = await getCtx(slug);
  if (!canEdit(ctx)) return fail(ctx, "err.notAllowed");
  const v = RiskInput.safeParse(input);
  if (!v.success) return fail(ctx, "err.nameRequired");
  return done(ctx, "plan.toast.added", { name: v.data.name }, (await writeWithEvents.insert(ctx, "risks", { ...v.data, prevLikelihood: v.data.likelihood, prevImpact: v.data.impact, status: "open" }, { section: "risks" })).undo);
}
const RiskPatch = z.object({ likelihood: level, impact: level, mitigation: z.string(), status: z.enum(["open", "mitigated"]), ownerId: z.string().nullable() }).partial();
export async function updateRisk(slug: string, id: string, patch: z.input<typeof RiskPatch>): Promise<Result> {
  const ctx = await getCtx(slug);
  if (!canEdit(ctx)) return fail(ctx, "err.notAllowed");
  const r = await row(ctx, risks, id);
  const v = RiskPatch.safeParse(patch);
  if (!r || !v.success) return fail(ctx, "err.invalid");
  // Re-scoring keeps the old score as "previous" so the trend shows the change.
  const rescored = v.data.likelihood !== undefined || v.data.impact !== undefined ? { prevLikelihood: r.likelihood, prevImpact: r.impact } : {};
  return done(ctx, "plan.toast.saved", { name: r.name }, await writeWithEvents.update(ctx, "risks", id, { ...v.data, ...rescored }, { section: "risks" }));
}
export async function deleteRisk(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const r = await row(ctx, risks, id);
  if (!canEdit(ctx) || !r) return fail(ctx, "err.notAllowed");
  return done(ctx, "plan.toast.deleted", { name: r.name }, await writeWithEvents.remove(ctx, "risks", id, [], { section: "risks" }));
}

/* Committees */
const CommitteeInput = z.object({ name: z.string().trim().min(1), chairId: z.string().nullable(), memberIds: z.array(z.string()), cadence: z.string().trim(), charter: z.string().trim() });
export async function saveCommittee(slug: string, id: string | null, input: z.input<typeof CommitteeInput>): Promise<Result> {
  const ctx = await getCtx(slug);
  if (!ctx.actor.isAdmin) return fail(ctx, "err.notAllowed");
  const v = CommitteeInput.safeParse(input);
  if (!v.success) return fail(ctx, "err.nameRequired");
  if (id) return done(ctx, "plan.toast.saved", { name: v.data.name }, await writeWithEvents.update(ctx, "committees", id, v.data, { section: "committees" }));
  return done(ctx, "plan.toast.added", { name: v.data.name }, (await writeWithEvents.insert(ctx, "committees", { ...v.data, sort: 99 }, { section: "committees" })).undo);
}
export async function deleteCommittee(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const c = await row(ctx, committees, id);
  if (!ctx.actor.isAdmin || !c || c.isBoard) return fail(ctx, "err.notAllowed");
  return done(ctx, "plan.toast.deleted", { name: c.name }, await writeWithEvents.remove(ctx, "committees", id, [], { section: "committees" }));
}

/* Board packs */
export async function createPack(slug: string, templateId: string, meetingId: string | null): Promise<Result & { id?: string }> {
  const ctx = await getCtx(slug);
  if (!canEdit(ctx)) return fail(ctx, "err.notAllowed");
  const [t] = await db.select().from(templates).where(and(eq(templates.orgId, ctx.org.id), eq(templates.id, templateId), eq(templates.type, "report")));
  if (!t) return fail(ctx, "err.invalid");
  const [m] = meetingId ? await db.select().from(meetings).where(and(eq(meetings.orgId, ctx.org.id), eq(meetings.id, meetingId))) : [];
  const sections: PackSectionRow[] = ((t.body as { sections?: PackSection[] }).sections ?? []).map((key) => ({ key, on: true, note: "" }));
  const name = m ? `${t.name.split(" — ")[0]} — ${m.name}` : t.name;
  const { id, undo } = await writeWithEvents.insert(ctx, "boardPacks", { name, meetingId: m?.id ?? null, templateId: t.id, sections, asks: [], status: "draft", reads: {}, preparedBy: ctx.me.id }, { section: "board_packs" });
  return { ...done(ctx, "plan.toast.added", { name }, undo), id };
}
const PackPatch = z.object({
  sections: z.array(z.object({ key: z.enum(PACK_SECTIONS), on: z.boolean(), note: z.string() })),
  asks: z.array(z.string().trim().min(1)),
  name: z.string().trim().min(1),
}).partial();
export async function updatePack(slug: string, id: string, patch: z.input<typeof PackPatch>): Promise<Result> {
  const ctx = await getCtx(slug);
  const p = await row(ctx, boardPacks, id);
  const v = PackPatch.safeParse(patch);
  if (!canEdit(ctx) || !p) return fail(ctx, "err.notAllowed");
  if (!v.success) return fail(ctx, "err.invalid");
  return done(ctx, "plan.toast.saved", { name: p.name }, await writeWithEvents.update(ctx, "boardPacks", id, v.data, { section: "board_packs" }));
}
export async function setPackStatus(slug: string, id: string, status: "draft" | "sent"): Promise<Result> {
  const ctx = await getCtx(slug);
  const p = await row(ctx, boardPacks, id);
  if (!canEdit(ctx) || !p) return fail(ctx, "err.notAllowed");
  return done(ctx, status === "sent" ? "gov.toast.sent" : "gov.toast.draft", { name: p.name }, await writeWithEvents.update(ctx, "boardPacks", id, { status, sentAt: status === "sent" ? today() : null }, { section: "board_packs" }));
}
/** A director opens the sent pack: record when they read it. */
export async function markPackRead(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const p = await row(ctx, boardPacks, id);
  if (!p || p.status !== "sent" || p.reads[ctx.me.id]) return { ok: true, message: "" };
  await writeWithEvents.update(ctx, "boardPacks", id, { reads: { ...p.reads, [ctx.me.id]: today() } }, { section: "board_packs" });
  return { ok: true, message: "" };
}
export async function deletePack(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const p = await row(ctx, boardPacks, id);
  if (!canEdit(ctx) || !p) return fail(ctx, "err.notAllowed");
  return done(ctx, "plan.toast.deleted", { name: p.name }, await writeWithEvents.remove(ctx, "boardPacks", id, [], { section: "board_packs" }));
}
/** Save a pack's sections as a company report template. */
export async function savePackAsTemplate(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const p = await row(ctx, boardPacks, id);
  if (!canEdit(ctx) || !p) return fail(ctx, "err.notAllowed");
  const name = `${p.name} (${ctx.t["tpl.company"] ?? "company"})`;
  return done(ctx, "plan.toast.added", { name }, (await writeWithEvents.insert(ctx, "templates", { type: "report", name, category: "board", description: "", source: "company", published: true, body: { sections: p.sections.filter((s) => s.on).map((s) => s.key) } }, { section: "templates" })).undo);
}
export async function deleteReportTemplate(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const [t] = await db.select().from(templates).where(and(eq(templates.orgId, ctx.org.id), eq(templates.id, id)));
  if (!canEdit(ctx) || !t || t.source === "betelos") return fail(ctx, "err.notAllowed");
  return done(ctx, "plan.toast.deleted", { name: t.name }, await writeWithEvents.remove(ctx, "templates", id, [], { section: "templates" }));
}

/* Investor updates */
export async function newInvestorUpdate(slug: string): Promise<Result> {
  const ctx = await getCtx(slug);
  if (!canEdit(ctx)) return fail(ctx, "err.notAllowed");
  const month = today().slice(0, 7);
  const [prev] = await db.select().from(investorUpdates).where(eq(investorUpdates.orgId, ctx.org.id)).orderBy(investorUpdates.month);
  return done(ctx, "plan.toast.added", { name: month }, (await writeWithEvents.insert(ctx, "investorUpdates", { month, status: "draft", kpiIds: prev?.kpiIds ?? [], recipients: prev?.recipients ?? 0 }, { section: "investor_updates" })).undo);
}
const UpdatePatch = z.object({ highlights: z.string(), lowlights: z.string(), asks: z.string(), thanks: z.string(), kpiIds: z.array(z.string()) }).partial();
export async function updateInvestorUpdate(slug: string, id: string, patch: z.input<typeof UpdatePatch>): Promise<Result> {
  const ctx = await getCtx(slug);
  const u = await row(ctx, investorUpdates, id);
  const v = UpdatePatch.safeParse(patch);
  if (!canEdit(ctx) || !u || u.status !== "draft") return fail(ctx, "err.notAllowed");
  if (!v.success) return fail(ctx, "err.invalid");
  return done(ctx, "plan.toast.saved", { name: u.month }, await writeWithEvents.update(ctx, "investorUpdates", id, v.data, { section: "investor_updates" }));
}
export async function publishInvestorUpdate(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const u = await row(ctx, investorUpdates, id);
  if (!canEdit(ctx) || !u) return fail(ctx, "err.notAllowed");
  return done(ctx, "gov.toast.published", { name: u.month }, await writeWithEvents.update(ctx, "investorUpdates", id, { status: "published", publishedAt: today() }, { section: "investor_updates" }));
}
export async function deleteInvestorUpdate(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const u = await row(ctx, investorUpdates, id);
  if (!canEdit(ctx) || !u) return fail(ctx, "err.notAllowed");
  return done(ctx, "plan.toast.deleted", { name: u.month }, await writeWithEvents.remove(ctx, "investorUpdates", id, [], { section: "investor_updates" }));
}
