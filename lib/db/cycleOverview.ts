import "server-only";
import { and, desc, eq, gte, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { events, changeRequests, periodSnapshots } from "@/db/schema";
import type { Ctx } from "./context";
import { load } from "./home";
import { getPeriods } from "./periods";
import { fill } from "@/lib/domain/format";
import { formatValue, addWeeks } from "@/lib/domain/okr";
import { countdown } from "@/lib/domain/periods";
import { treeOrder } from "@/lib/domain/units";
import { scopeChange, scopeCounts, onPaceShare, cycleStage, planningCounts } from "@/lib/domain/cycleOverview";
import type { ScopeRow, TeamReadyRow } from "@/components/betelos/home/types";


const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/**
 * Execution › Cycle › Overview (F1, AC53): the stage and days left, share on pace and scope change since the start snapshot,
 * a timeline from planning to close, and a readiness row per team (key results, on pace, checked in this week, next period's plan).
 */
export async function cycleOverview(ctx: Ctx) {
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const ps = await getPeriods(ctx.org.id);
  const quarters = ps.filter((p) => !p.annual);
  const stage = cycleStage(quarters.map((p) => p.state));
  const run = quarters.find((p) => p.state === "closing") ?? quarters.find((p) => p.state === "current") ?? null;
  const next = quarters.find((p) => p.state === "next") ?? null;
  const today = new Date().toISOString().slice(0, 10);
  if (!run) return { stage, stageLabel: t(`cycleOverview.stage.${stage}`), period: null, next: next ? { label: next.label } : null } as const;

  const d = await load(ctx, run.id);
  const nd = next ? await load(ctx, next.id) : null;
  const statuses = d.krs.map((k) => d.row(k).status);
  const cd = countdown(run, today);

  // Scope: the start snapshot against the period's objectives and key results now.
  const [snap] = await db.select().from(periodSnapshots).where(and(eq(periodSnapshots.orgId, ctx.org.id), eq(periodSnapshots.periodId, run.id), eq(periodSnapshots.kind, "start"))).orderBy(desc(periodSnapshots.createdAt)).limit(1);
  const now = d.objs.map((o) => ({ objectiveId: o.id, title: o.title, krs: d.krs.filter((k) => k.objectiveId === o.id).map((k) => ({ id: k.id, title: k.title, target: k.target })) }));
  const lines = snap ? scopeChange(snap.items.map((o) => ({ objectiveId: o.objectiveId, title: o.title, krs: o.krs.map((k) => ({ id: k.id, title: k.title, target: k.target })) })), now) : [];

  // Who and when: the latest matching event since the snapshot (or the approved change request for a target).
  const since = snap?.createdAt ?? new Date(0);
  const krIds = lines.map((l) => l.krId);
  const objIds = snap ? [...new Set(snap.items.filter((o) => o.krs.some((k) => krIds.includes(k.id))).map((o) => o.objectiveId))] : [];
  const [evs, crs] = krIds.length ? await Promise.all([
    db.select().from(events).where(and(eq(events.orgId, ctx.org.id), inArray(events.entityId, [...krIds, ...objIds]), gte(events.createdAt, since))).orderBy(desc(events.createdAt)),
    db.select().from(changeRequests).where(and(eq(changeRequests.orgId, ctx.org.id), inArray(changeRequests.keyResultId, krIds), eq(changeRequests.status, "approved"))),
  ]) : [[], []];
  const fmt = (krId: string, v: number | null) => { if (v === null) return "—"; const k = d.krById.get(krId); return k ? formatValue(v, k.format) : String(v); };
  const scope: ScopeRow[] = lines.map((l) => {
    const objOf = snap?.items.find((o) => o.krs.some((k) => k.id === l.krId))?.objectiveId;
    const ev = l.kind === "retargeted" ? evs.find((e) => e.entityId === l.krId && e.field === "target")
      : l.kind === "added" ? evs.find((e) => e.entityId === l.krId && e.kind === "added")
        : evs.find((e) => (e.entityId === l.krId || e.entityId === objOf) && e.kind === "removed");
    const cr = !ev && l.kind === "retargeted" ? crs.find((c) => c.keyResultId === l.krId) : undefined;
    const by = ev ? d.p(ev.actorId) : cr ? d.p(cr.requestedBy) : null;
    const at = ev?.createdAt ?? cr?.decidedAt ?? null;
    const change = l.kind === "retargeted" ? `${fmt(l.krId, l.before)} → ${fmt(l.krId, l.after)}` : l.kind === "added" ? t("cycleOverview.target", { v: fmt(l.krId, l.after) }) : t("cycleOverview.target", { v: String(l.before ?? "—") });
    return { id: `${l.kind}:${l.krId}`, krId: l.krId, kind: l.kind, kindLabel: t(`cycleOverview.kind.${l.kind}`), title: l.title, objective: l.objective, change, by, atLabel: at ? day(at) : "—" };
  });

  // One row per unit with key results this period: key results, share on pace, how many checked in this week, the next period's plan.
  const ordered = treeOrder(d.units);
  const plan = nd ? new Map(planningCounts(ordered, nd.objs.map((o) => ({ unitId: o.unitId, approval: o.approval }))).map((r) => [r.id, r])) : null;
  const teams: TeamReadyRow[] = ordered.flatMap((u) => {
    const ks = d.krs.filter((k) => k.unitId === u.id);
    if (!ks.length) return [];
    const done = new Set(d.ci.filter((c) => c.week === d.week).map((c) => c.keyResultId));
    const pc = plan?.get(u.id);
    const planText = !pc ? "—" : pc.draft + pc.inReview + pc.approved === 0 ? t("cycleOverview.plan.none") : t("cycleOverview.plan.counts", { d: pc.draft, r: pc.inReview, a: pc.approved });
    return [{ id: u.id, name: u.name, krs: ks.length, onPace: onPaceShare(ks.map((k) => d.row(k).status)), checkedIn: ks.filter((k) => done.has(k.id)).length, plan: planText }];
  });

  const end = addWeeks(run.startOn, run.weeks);
  return {
    stage, stageLabel: t(`cycleOverview.stage.${stage}`),
    period: { id: run.id, label: run.label, startOn: run.startOn, endOn: end, closeOn: addWeeks(end, 1), today, countdown: cd ? t(`period.countdown.${cd.key}`, { n: cd.days }) : null },
    next: next ? { label: next.label, startOn: next.startOn } : null,
    onPace: onPaceShare(statuses),
    snapshot: !!snap, counts: scopeCounts(lines), scope, teams,
  } as const;
}
