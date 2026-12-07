import "server-only";
import { and, eq, gte } from "drizzle-orm";
import { db } from "@/db/client";
import { checkIns, planSnapshots, tasks, risks, decisions } from "@/db/schema";
import { getPlan } from "./strategy";
import { getPeople } from "./queries";
import { asOfDate } from "@/lib/domain/heatmap";
import { checkInsPerWeek, deliveredVsPace, weekOfQuarter, lastWeeks } from "@/lib/domain/overview";
import { riskScore, sortRisks } from "@/lib/domain/governance";
import { INITIATIVE_STATUSES } from "@/lib/domain/enums";
import type { Ctx } from "./context";

const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** Plan overview box (prototype planOverview + ovMorePlan): three charts, and a second row for double size. */
export async function planOverviewVM(ctx: Ctx) {
  const today = asOfDate(ctx.org.settings);
  const from = lastWeeks(today, 9)[0]!.start;
  const [plan, cks, snaps, ts, rs, ds, ppl] = await Promise.all([
    getPlan(ctx),
    db.select({ at: checkIns.createdAt, status: checkIns.status }).from(checkIns).where(and(eq(checkIns.orgId, ctx.org.id), gte(checkIns.createdAt, new Date(`${from}T00:00:00Z`)))),
    db.select({ week: planSnapshots.week, progress: planSnapshots.progress }).from(planSnapshots).where(eq(planSnapshots.orgId, ctx.org.id)),
    db.select().from(tasks).where(eq(tasks.orgId, ctx.org.id)),
    db.select().from(risks).where(and(eq(risks.orgId, ctx.org.id), eq(risks.status, "open"))),
    db.select().from(decisions).where(and(eq(decisions.orgId, ctx.org.id), eq(decisions.status, "proposed"))),
    getPeople(ctx.org.id),
  ]);
  const progress = plan.roll.plan.progress;
  const name = (id: string | null) => ppl.find((p) => p.id === id)?.name ?? "";
  const krs = plan.keyResults;
  const urgent = ts.filter((t) => t.status !== "done" && t.due && t.due <= addDays(today, 7)).sort((a, b) => a.due!.localeCompare(b.due!));
  const important = [
    ...sortRisks(rs).filter((r) => riskScore(r) >= 15).map((r) => ({ key: `risk:${r.id}`, name: r.name, kind: "risk" as const, score: riskScore(r) })),
    ...ds.map((d) => ({ key: `decision:${d.id}`, name: d.title, kind: "decision" as const, score: 0 })),
  ];
  return {
    summary: { progress, week: weekOfQuarter(today) },
    weekly: checkInsPerWeek(cks.map((c) => ({ at: c.at.toISOString().slice(0, 10), status: c.status })), today),
    delivered: deliveredVsPace(snaps, progress, today),
    pillars: plan.pillars.map((p) => ({ id: p.id, name: p.name, ...plan.roll.pillar.get(p.id)! })),
    more: {
      numbers: {
        objectives: plan.objectives.length,
        krsOn: krs.filter((k) => k.status === "on_track" || k.status === "completed").length, krs: krs.length,
        delayed: plan.initiatives.filter((i) => i.status === "delayed").length,
        overdue: ts.filter((t) => t.status !== "done" && t.due && t.due < today).length,
        highRisks: rs.filter((r) => riskScore(r) >= 15).length,
        toVote: ds.length,
      },
      byStatus: INITIATIVE_STATUSES.map((s) => ({ status: s, n: plan.initiatives.filter((i) => i.status === s).length })),
      urgent: { items: urgent.slice(0, 5).map((t) => ({ key: `task:${t.id}`, name: t.name, due: t.due!, owner: name(t.ownerId) })), more: Math.max(0, urgent.length - 5) },
      important: { items: important.slice(0, 5), more: Math.max(0, important.length - 5) },
    },
  };
}
export type PlanOverviewVM = Awaited<ReturnType<typeof planOverviewVM>>;
