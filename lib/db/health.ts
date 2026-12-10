import "server-only";
import { and, eq, inArray, asc } from "drizzle-orm";
import { db } from "@/db/client";
import { healthMetrics, healthCheckIns } from "@/db/schema";
import type { Ctx } from "./context";
import { getUnits, getPeople } from "./queries";
import { weekOf, lastWeeks, isoWeek } from "@/lib/domain/okr";
import { healthStatus, healthTrend, redForTwoWeeks, canManageHealth, canCheckInHealth, MAX_METRICS, type HealthTone } from "@/lib/domain/health";
import { fill } from "@/lib/domain/format";
import type { HealthRow } from "@/components/betelos/home/types";

const num = (n: number, suffix: string) => `${Number.isInteger(n) ? n : Math.round(n * 100) / 100}${suffix}`;

/** Home › My team › Health metrics: each metric's latest value, status, the last 4 weeks, and who may do what (F16). */
export async function healthPanel(ctx: Ctx, unitId: string) {
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [ms, units, people] = await Promise.all([
    db.select().from(healthMetrics).where(and(eq(healthMetrics.orgId, ctx.org.id), eq(healthMetrics.unitId, unitId))).orderBy(asc(healthMetrics.sort), asc(healthMetrics.createdAt)),
    getUnits(ctx.org.id), getPeople(ctx.org.id),
  ]);
  const cis = ms.length ? await db.select().from(healthCheckIns).where(inArray(healthCheckIns.metricId, ms.map((m) => m.id))) : [];
  const weeks = lastWeeks(weekOf(new Date()), 4);
  const manage = canManageHealth(ctx.actor, unitId, units);
  const rows: HealthRow[] = ms.map((m) => {
    const byWeek = weeks.map((w) => cis.find((c) => c.metricId === m.id && c.week === w)?.value ?? null);
    const known = byWeek.filter((v): v is number => v !== null);
    const last = known[known.length - 1];
    const tones = byWeek.map((v) => (v === null ? null : healthStatus(m, v))).filter((x): x is HealthTone => !!x);
    const owner = people.find((p) => p.id === m.ownerId);
    return {
      id: m.id, title: m.title, owner: owner ? { id: owner.id, name: owner.name, initials: owner.initials, color: owner.color } : null,
      rule: t(m.better === "above" ? "health.rule.above" : "health.rule.below", { green: num(m.green, m.suffix), red: num(m.red, m.suffix) }),
      valueText: last === undefined ? null : num(last, m.suffix), tone: last === undefined ? null : healthStatus(m, last),
      trend: healthTrend(m, known), weeks: weeks.map((w, i) => ({ label: t("okr.week", { n: isoWeek(w) }), value: byWeek[i] === null ? null : num(byWeek[i]!, m.suffix), tone: byWeek[i] === null ? null : healthStatus(m, byWeek[i]!) })),
      redHint: redForTwoWeeks(tones), checkedThisWeek: byWeek[3] !== null, canCheckIn: !ctx.actor.viewer && canCheckInHealth(ctx.actor, m, units), canManage: manage,
    };
  });
  return { rows, canAdd: manage && ms.length < MAX_METRICS, unitId };
}
