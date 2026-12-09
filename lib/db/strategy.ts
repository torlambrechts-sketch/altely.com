import "server-only";
import { eq, asc } from "drizzle-orm";
import { db } from "@/db/client";
import { pillars } from "@/db/schema";
import type { Ctx } from "./context";
import { load, myTeams } from "./home";
import { treeOrder, descendantIds } from "@/lib/domain/units";
import { avgProgress } from "@/lib/domain/okr";
import { periodWeek } from "@/lib/domain/strategy";
import type { KrRow, ObjectiveRow, PillarCard, P } from "@/components/betelos/home/types";

const DAY = 86_400_000;
const date = (iso: string, o: Intl.DateTimeFormatOptions, loc = "en-GB") => new Date(`${iso}T00:00:00Z`).toLocaleDateString(loc, { ...o, timeZone: "UTC" });
const dm = (iso: string) => date(iso, { day: "numeric", month: "short" });
const my = (iso: string) => date(iso, { month: "short", year: "numeric" }, "en-US");
const plusDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

/** Strategy › Foundation: purpose, ambition, pillars with their company objectives, how we work and the strategy period. */
export async function foundation(ctx: Ctx) {
  const d = await load(ctx);
  const s = d.strategy;
  if (!s) return null;
  const ps = await db.select().from(pillars).where(eq(pillars.orgId, ctx.org.id)).orderBy(asc(pillars.sort));
  const rows = new Map<string, KrRow>();
  const cards: PillarCard[] = ps.map((p) => ({
    id: p.id, title: p.title, tone: p.tone, owner: d.p(p.ownerId),
    objectives: d.objs.filter((o) => o.pillarId === p.id).map((o) => ({
      id: o.id, title: o.title,
      krs: d.krs.filter((k) => k.objectiveId === o.id).map((k) => { const r = d.row(k); rows.set(r.id, r); return r; }),
    })),
  }));
  const period = d.period;
  const owner: P | null = d.p(s.ownerId);
  return {
    purpose: s.purpose, ambition: s.ambition, horizon: s.horizon, pillars: cards, howWeWork: s.howWeWork, krs: [...rows.values()],
    period: {
      horizon: [s.horizon, s.horizonStart && s.horizonEnd ? `${my(s.horizonStart)} – ${my(s.horizonEnd)}` : ""].filter(Boolean).join(" · "),
      current: period ? d.t("strategy.currentPeriod", { label: s.periodLabel, from: dm(period.start), to: dm(plusDays(period.start, period.weeks * 7 - 1)), n: periodWeek(period, d.week), of: period.weeks }) : s.periodLabel,
      nextReview: [s.nextReview, s.nextReviewOn ? dm(s.nextReviewOn) : ""].filter(Boolean).join(" · "),
      owner, ownerNote: s.ownerNote,
      published: s.publishedOn ? dm(s.publishedOn) : null,
    },
  };
}

/** Which units the Outline shows: my teams, the whole organisation, or one unit and everything under it. */
export type OutlineScope = "mine" | "all" | string;

/** Execution › Outline: objectives → key results for the chosen units, in org-chart order. */
export async function outline(ctx: Ctx, scope: OutlineScope) {
  const d = await load(ctx);
  const mine = await myTeams(ctx);
  const ordered = treeOrder(d.units);
  const unitIds = new Set(
    scope === "all" ? ordered.map((u) => u.id)
      : scope !== "mine" && d.unitById.has(scope) ? descendantIds(d.units, scope)
        : mine.map((u) => u.id),
  );
  const rank = new Map(ordered.map((u, i) => [u.id, i]));
  const objs = d.objs.filter((o) => unitIds.has(o.unitId)).sort((a, b) => rank.get(a.unitId)! - rank.get(b.unitId)! || a.sort - b.sort);
  const objectives: ObjectiveRow[] = objs.map((o) => {
    const ks = d.krs.filter((k) => k.objectiveId === o.id);
    const sup = o.supportsKrId ? d.krById.get(o.supportsKrId) : undefined;
    return {
      id: o.id, title: o.title, owner: d.p(o.ownerId), unitName: d.unitById.get(o.unitId)?.name ?? "", progress: avgProgress(ks, d.ci, d.week),
      supports: sup ? { krId: sup.id, title: sup.title, unitName: d.unitById.get(sup.unitId)?.name ?? "" } : null, krIds: ks.map((k) => k.id),
    };
  });
  // Rows for the drawer: the shown key results plus the ones they support.
  const ids = new Set([...objectives.flatMap((o) => o.krIds), ...objectives.flatMap((o) => (o.supports ? [o.supports.krId] : []))]);
  const scopeName = scope === "all" ? d.t("outline.all") : scope !== "mine" && d.unitById.has(scope) ? d.unitById.get(scope)!.name : mine.map((u) => u.name).join(" + ");
  const p = d.period;
  return {
    objectives, krs: d.krs.filter((k) => ids.has(k.id)).map(d.row),
    kicker: [scopeName, d.strategy?.periodLabel, p ? d.t("strategy.weekOf", { n: periodWeek(p, d.week), of: p.weeks }) : ""].filter(Boolean).join(" · "),
    scope: scope === "all" || (scope !== "mine" && d.unitById.has(scope)) ? scope : "mine",
    options: [
      { value: "mine", label: d.t("outline.mine") },
      { value: "all", label: d.t("outline.all") },
      ...ordered.map((u) => ({ value: u.id, label: `${"  ".repeat(u.depth)}${u.name}` })),
    ],
  };
}
