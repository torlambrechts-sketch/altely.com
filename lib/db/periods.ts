import "server-only";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { periods, objectives, keyResults } from "@/db/schema";
import { isOpen, pickPeriod, lastWeek, startNext, closingCandidate, annualCycle, dueToClose, ungradedByTeam } from "@/lib/domain/periods";
import { getUnits } from "./queries";
import type { Ctx } from "./context";
import { logSystem } from "./writeWithEvents";

/** The org's periods, oldest first. */
export const getPeriods = (orgId: string) => db.select().from(periods).where(eq(periods.orgId, orgId)).orderBy(asc(periods.startOn));

/** The period of an objective (`null` for old rows without one, which count as current). */
export async function objectivePeriod(ctx: Ctx, objectiveId: string) {
  const [o] = await db.select({ periodId: objectives.periodId }).from(objectives).where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.id, objectiveId)));
  if (!o?.periodId) return null;
  const [p] = await db.select({ state: periods.state, startOn: periods.startOn, weeks: periods.weeks }).from(periods).where(and(eq(periods.orgId, ctx.org.id), eq(periods.id, o.periodId)));
  return p ?? null;
}
/** Is the objective's period still open (not closed)? */
export const objectiveOpen = async (ctx: Ctx, objectiveId: string) => isOpen(await objectivePeriod(ctx, objectiveId));

/** The period of a key result (through its objective). */
export async function krPeriod(ctx: Ctx, krId: string) {
  const [k] = await db.select({ objectiveId: keyResults.objectiveId }).from(keyResults).where(and(isNull(keyResults.deletedAt), eq(keyResults.orgId, ctx.org.id), eq(keyResults.id, krId)));
  return k ? objectivePeriod(ctx, k.objectiveId) : null;
}

/** The period a new objective goes into: the one asked for if it is open, else the current one. `false` = asked for a closed or unknown period. */
export async function periodForNew(ctx: Ctx, periodId?: string | null): Promise<string | null | false> {
  const ps = await getPeriods(ctx.org.id);
  if (periodId) { const p = ps.find((x) => x.id === periodId); return p && isOpen(p) ? p.id : false; }
  return pickPeriod(ps)?.id ?? null;
}

const fmt = (iso: string, year = false) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}), timeZone: "UTC" });
const endOf = (p: { startOn: string; weeks: number }) => new Date(Date.parse(`${lastWeek(p)}T00:00:00Z`) + 6 * 86_400_000).toISOString().slice(0, 10);
/** "28 Sept – 27 Dec 2026". */
export const periodDates = (p: { startOn: string; weeks: number }) => `${fmt(p.startOn)} – ${fmt(endOf(p), true)}`;

/** Settings › Periods: every period, newest first, and what "Start next period" would do (labels for the confirm). */
export async function periodList(ctx: Ctx) {
  const [ps, objs, units] = await Promise.all([getPeriods(ctx.org.id), db.select({ periodId: objectives.periodId, decision: objectives.decision, unitId: objectives.unitId }).from(objectives).where(and(eq(objectives.orgId, ctx.org.id), isNull(objectives.deletedAt))), getUnits(ctx.org.id)]);
  const plan = startNext(ps);
  const cur = ps.find((p) => p.id === plan.close);
  const becomes = plan.promote ? ps.find((p) => p.id === plan.promote)?.label : plan.create.find((c) => c.state === "current")?.label;
  return {
    closing: closingCandidate(ps)?.label ?? null, annual: annualCycle(ps)?.label ?? null,
    rows: [...ps].reverse().map((p) => ({ id: p.id, label: p.annual ? `${p.label} (annual)` : p.label, state: p.state, dates: periodDates(p), objectives: objs.filter((o) => o.periodId === p.id).length })),
    start: cur && becomes ? { current: cur.label, next: becomes, ungraded: objs.filter((o) => o.periodId === cur.id && !o.decision).length,
      // AC13 (v18): the teams not done grading, listed in the confirm before the admin starts the next period anyway.
      notDone: ungradedByTeam(objs.filter((o) => o.periodId === cur.id), units) } : null,
  };
}

/** Daily job (F1): every org's current quarter whose end date has passed moves to Closing (grading open, check-ins locked). */
export async function autoClosePeriods(today = new Date().toISOString().slice(0, 10)) {
  const all = await db.select().from(periods);
  const ids = dueToClose(all, today);
  if (ids.length) {
    await db.update(periods).set({ state: "closing", updatedAt: new Date() }).where(inArray(periods.id, ids));
    // AC47: the job's step is history too — actor Altely (empty), source "job".
    await logSystem(all.filter((p) => ids.includes(p.id)).map((p) => ({ orgId: p.orgId, entityType: "period", entityId: p.id, unitId: null, kind: "edited" as const, section: "periods", field: "state", before: p.state, after: "closing", note: p.label })));
  }
  return { closed: ids.length };
}
