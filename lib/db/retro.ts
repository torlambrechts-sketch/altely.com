import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { retros } from "@/db/schema";
import type { Ctx } from "./context";
import type { load } from "./home";
import { latest } from "@/lib/domain/okr";
import { midWeek, confidenceAccuracy, canWriteRetro, retroDone } from "@/lib/domain/retro";
import { objectiveScore } from "@/lib/domain/grading";
import { treeOrder } from "@/lib/domain/units";
import type { RetroRow, AccuracyPoint } from "@/components/betelos/home/types";

type D = Awaited<ReturnType<typeof load>>;

/** Close › Team retrospectives: per unit with key results in the period, its three answers, mid-cycle confidence, final score and confidence accuracy. */
export async function teamRetros(ctx: Ctx, d: D, unitIds: Set<string>): Promise<{ rows: RetroRow[]; points: AccuracyPoint[]; accuracy: number | null }> {
  if (!d.per || !d.period) return { rows: [], points: [], accuracy: null };
  const mid = midWeek(d.period.start, d.period.weeks);
  const saved = await db.select().from(retros).where(and(eq(retros.orgId, ctx.org.id), eq(retros.periodId, d.per.id)));
  const open = d.per.state !== "next";
  const pairOf = (k: D["krs"][number]) => ({ confidence: latest(k.id, d.ci, mid)?.confidence ?? null, score: d.row(k).score ?? 0 });
  const points: AccuracyPoint[] = [];
  const rows: RetroRow[] = treeOrder(d.units).filter((u) => unitIds.has(u.id)).map((u) => {
    const ks = d.krs.filter((k) => k.unitId === u.id);
    if (!ks.length) return null;
    const pairs = ks.map((k) => { const p = pairOf(k); if (p.confidence !== null) points.push({ id: k.id, label: `${k.title} (${u.name})`, confidence: p.confidence, score: p.score }); return p; });
    const known = pairs.filter((p) => p.confidence !== null);
    const r = saved.find((x) => x.unitId === u.id) ?? null;
    return {
      unitId: u.id, name: u.name, krs: ks.length,
      midConfidence: known.length ? Math.round((known.reduce((a, p) => a + p.confidence!, 0) / known.length) * 10) / 10 : null,
      score: objectiveScore(pairs.map((p) => p.score)), accuracy: confidenceAccuracy(pairs),
      retro: r ? { worked: r.worked, notWorked: r.notWorked, change: r.change, by: d.p(r.authorId), done: retroDone(r) } : null,
      canWrite: open && canWriteRetro(ctx.actor, u.id, d.units),
    } satisfies RetroRow;
  }).filter((x): x is RetroRow => !!x);
  return { rows, points, accuracy: confidenceAccuracy(points) };
}
