// Plan snapshot: the whole plan (pillars, objectives, key results, initiatives) for one org.
import { asc, eq } from "drizzle-orm";
import type { DB } from "./client";
import { pillars, objectives, keyResults, initiatives } from "./schema";

export const PLAN_TABLES = { pillars, objectives, keyResults, initiatives } as const;
export type PlanSnapshot = {
  pillars: (typeof pillars.$inferSelect)[];
  objectives: (typeof objectives.$inferSelect)[];
  keyResults: (typeof keyResults.$inferSelect)[];
  initiatives: (typeof initiatives.$inferSelect)[];
};

export async function takePlanSnapshot(db: DB, orgId: string): Promise<PlanSnapshot> {
  const [p, o, k, i] = await Promise.all([
    db.select().from(pillars).where(eq(pillars.orgId, orgId)).orderBy(asc(pillars.sort)),
    db.select().from(objectives).where(eq(objectives.orgId, orgId)).orderBy(asc(objectives.sort)),
    db.select().from(keyResults).where(eq(keyResults.orgId, orgId)).orderBy(asc(keyResults.sort)),
    db.select().from(initiatives).where(eq(initiatives.orgId, orgId)).orderBy(asc(initiatives.sort)),
  ]);
  return { pillars: p, objectives: o, keyResults: k, initiatives: i };
}

/** Replace the org's working plan with a snapshot (Discard draft). */
export async function restorePlanSnapshot(db: DB, orgId: string, snap: PlanSnapshot) {
  const revive = <T extends Record<string, unknown>>(r: T) =>
    Object.fromEntries(Object.entries(r).map(([k, v]) => [k, /At$/.test(k) && v != null ? new Date(v as string | number) : v])) as T;
  await db.delete(initiatives).where(eq(initiatives.orgId, orgId));
  await db.delete(keyResults).where(eq(keyResults.orgId, orgId));
  await db.delete(objectives).where(eq(objectives.orgId, orgId));
  await db.delete(pillars).where(eq(pillars.orgId, orgId));
  if (snap.pillars.length) await db.insert(pillars).values(snap.pillars.map(revive));
  if (snap.objectives.length) await db.insert(objectives).values(snap.objectives.map(revive));
  if (snap.keyResults.length) await db.insert(keyResults).values(snap.keyResults.map(revive));
  if (snap.initiatives.length) await db.insert(initiatives).values(snap.initiatives.map(revive));
}
