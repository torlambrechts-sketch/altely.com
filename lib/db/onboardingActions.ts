"use server";
import { signUndo } from "./undoToken";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { orgs, pillars, objectives, plans, people } from "@/db/schema";
import { getCtx } from "./context";
import { writeWithEvents, type UndoOp } from "./writeWithEvents";
import { canManageOrg, canEditStrategy } from "@/lib/domain/permissions";
import { readPlan } from "@/lib/domain/planImport";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

/** Rename the organisation (onboarding step 1). */
export async function renameOrg(slug: string, name: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const v = z.string().trim().min(2).max(120).safeParse(name);
  if (!canManageOrg(ctx.actor)) return { ok: false, message: ctx.t["err.notAllowed"] ?? "" };
  if (!v.success) return { ok: false, message: ctx.t["auth.err.org"] ?? "" };
  const before = ctx.org.name;
  await db.update(orgs).set({ name: v.data, updatedAt: new Date() }).where(eq(orgs.id, ctx.org.id));
  return { ok: true, message: fill(ctx.t["onb.toast.renamed"] ?? "", { name: v.data }), undo: signUndo({ kind: "org-name", name: before }) };
}

export type PlanImportResult = Result & { pillars?: number; objectives?: number; keyResults?: number; errors?: { line: number; text: string }[] };

/** Import a plan from spreadsheet rows (CSV, pasted cells or an Excel sheet read in the browser). */
export async function importPlanRows(slug: string, rows: string[][]): Promise<PlanImportResult> {
  const ctx = await getCtx(slug);
  if (!canEditStrategy(ctx.actor)) return { ok: false, message: ctx.t["err.notAllowed"] ?? "" };
  const v = z.array(z.array(z.string().max(500)).max(30)).max(2000).safeParse(rows);
  if (!v.success) return { ok: false, message: ctx.t["err.invalid"] ?? "" };
  const { plan, errors } = readPlan(v.data, ctx.t["onb.importedPillar"] ?? "");
  const undo: UndoOp[] = [];
  const existing = await db.select().from(pillars).where(eq(pillars.orgId, ctx.org.id));
  let nP = 0, nO = 0, nK = 0;
  for (const [pi, p] of plan.entries()) {
    let pillarId = existing.find((x) => x.name.toLowerCase() === p.pillar.toLowerCase())?.id;
    if (!pillarId) {
      const r = await writeWithEvents.insert(ctx, "pillars", { name: p.pillar, description: "", sort: existing.length + pi }, { section: "import" });
      pillarId = r.id; undo.push(...r.undo); nP++;
    }
    for (const [oi, o] of p.objectives.entries()) {
      const [same] = await db.select().from(objectives).where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.pillarId, pillarId), eq(objectives.name, o.name)));
      let objectiveId = same?.id;
      if (!objectiveId) {
        const r = await writeWithEvents.insert(ctx, "objectives", { name: o.name, pillarId, ownerId: ctx.me.id, sort: oi }, { section: "import" });
        objectiveId = r.id; undo.push(...r.undo); nO++;
      }
      for (const [ki, k] of o.keyResults.entries()) {
        const r = await writeWithEvents.insert(ctx, "keyResults", { ...k, objectiveId, ownerId: ctx.me.id, status: "not_started", sort: ki }, { section: "import" });
        undo.push(...r.undo); nK++;
      }
    }
  }
  return {
    ok: true, message: fill(ctx.t["onb.toast.imported"] ?? "", { o: nO, k: nK }), undo: undo.length ? signUndo({ kind: "ops", ops: undo.reverse() }) : undefined,
    pillars: nP, objectives: nO, keyResults: nK,
    errors: errors.map((e) => ({ line: e.line, text: fill(ctx.t[`onb.err.${e.code}`] ?? e.code, { value: e.value ?? "" }) })),
  };
}

/** Mark onboarding as done. */
export async function finishOnboarding(slug: string): Promise<Result> {
  const ctx = await getCtx(slug);
  if (!canManageOrg(ctx.actor)) return { ok: false, message: ctx.t["err.notAllowed"] ?? "" };
  await db.update(orgs).set({ settings: { ...ctx.org.settings, onboarded: true } }).where(eq(orgs.id, ctx.org.id));
  return { ok: true, message: ctx.t["onb.toast.done"] ?? "" };
}

/** Plans: switch the organisation's plan (no payment provider yet). Refused if the plan has fewer seats than people in use. */
export async function choosePlan(slug: string, key: string): Promise<Result> {
  const ctx = await getCtx(slug);
  if (!canManageOrg(ctx.actor)) return { ok: false, message: ctx.t["err.notAllowed"] ?? "" };
  const [p] = await db.select().from(plans).where(eq(plans.key, key));
  if (!p) return { ok: false, message: ctx.t["err.invalid"] ?? "" };
  const seatsInUse = (await db.select({ s: people.status }).from(people).where(eq(people.orgId, ctx.org.id))).filter((x) => x.s !== "inactive").length;
  if (p.maxSeats != null && seatsInUse > p.maxSeats) return { ok: false, message: fill(ctx.t["bill.err.seats"] ?? "", { n: p.maxSeats }) };
  const before = ctx.org.settings.plan ?? null;
  await db.update(orgs).set({ settings: { ...ctx.org.settings, plan: key } }).where(eq(orgs.id, ctx.org.id));
  return { ok: true, message: fill(ctx.t["bill.toast.changed"] ?? "", { name: p.name }), undo: signUndo({ kind: "org-plan", plan: before }) };
}
