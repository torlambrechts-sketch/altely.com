import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { publishedReviews, sessionRecords } from "@/db/schema";
import { getPeople } from "./queries";
import type { Ctx } from "./context";

const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Published mid-cycle reviews of a period, newest first (AC24). */
export async function publishedReviewsOf(ctx: Ctx, periodId: string | null | undefined) {
  if (!periodId) return [];
  const [rows, people] = await Promise.all([
    db.select().from(publishedReviews).where(and(eq(publishedReviews.orgId, ctx.org.id), eq(publishedReviews.periodId, periodId))).orderBy(desc(publishedReviews.createdAt)),
    getPeople(ctx.org.id),
  ]);
  return rows.map((r) => ({ id: r.id, moved: r.moved, atRisk: r.atRisk, decisions: r.decisions, by: people.find((p) => p.id === r.publishedBy)?.name ?? "", atLabel: day(r.createdAt) }));
}

/** Units that submitted their planning session for a period, with when (AC25). */
export async function submittedSessions(ctx: Ctx, periodId: string) {
  const rows = await db.select().from(sessionRecords).where(and(eq(sessionRecords.orgId, ctx.org.id), eq(sessionRecords.periodId, periodId))).orderBy(desc(sessionRecords.createdAt));
  const out = new Map<string, { atLabel: string; ideas: number }>();
  for (const r of rows) if (!out.has(r.unitId)) out.set(r.unitId, { atLabel: day(r.createdAt), ideas: r.ideas.length });
  return out;
}
