import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { checkIns, decisions } from "@/db/schema";
import { asOfDate } from "@/lib/domain/heatmap";
import { wtpStatus, htwStatus, guardStatus, timeUsed, type ItemLinks, type LinkedKr } from "@/lib/domain/foundationStatus";
import type { Foundation, Plan } from "./strategy";
import type { Ctx } from "./context";

/** Foundation overview tab and tab badges (prototype ftOverview, ftWtpRows, ftHtw, ftGr): statuses come from the key results each item links to. */
export async function foundationOverviewVM(ctx: Ctx, f: Foundation, plan: Plan) {
  const today = asOfDate(ctx.org.settings);
  const [cks, ds] = await Promise.all([
    db.select().from(checkIns).where(eq(checkIns.orgId, ctx.org.id)).orderBy(desc(checkIns.createdAt)),
    db.select({ id: decisions.id, title: decisions.title, status: decisions.status }).from(decisions).where(eq(decisions.orgId, ctx.org.id)),
  ]);
  const krs: LinkedKr[] = plan.keyResults.map((k) => ({ id: k.id, name: k.name, status: k.status, current: k.current, target: k.target, unitLabel: k.unitLabel }));
  const links = (i: { extra: unknown }) => (i.extra ?? {}) as ItemLinks;
  const sec = (s: string) => f.items.filter((i) => i.section === s);
  const status: Record<string, string> = {};
  const evidence: Record<string, { krId: string | null; text: string }> = {};
  const wtp = sec("wtp").map((i) => { const r = wtpStatus(links(i), krs); status[i.id] = r.status; evidence[i.id] = { krId: r.kr?.id ?? null, text: r.kr ? `${r.kr.name}: ${r.kr.current} / ${r.kr.target}${r.kr.unitLabel ? ` ${r.kr.unitLabel}` : ""}` : links(i).ambition ?? "" }; return { key: i.key, status: r.status }; });
  const htw = sec("htw").map((i) => { const r = htwStatus(links(i), krs); status[i.id] = r.status; evidence[i.id] = { krId: r.krs[0]?.id ?? null, text: r.krs.map((k) => k.name).join(" · ") }; return { key: i.key, status: r.status }; });
  const guards = sec("guardrail").map((i) => { const r = guardStatus(links(i), krs); status[i.id] = r.status; evidence[i.id] = { krId: r.kr?.id ?? null, text: r.kr ? `${r.kr.current}${r.kr.unitLabel === "%" ? " %" : r.kr.unitLabel ? ` ${r.kr.unitLabel}` : ""}` : "" }; return { key: i.key, value: i.value, status: r.status, now: evidence[i.id]!.text }; });

  const P = plan.pillars.map((p) => ({ id: p.id, name: p.name, ...plan.roll.pillar.get(p.id)! }));
  const off = P.filter((p) => p.status === "off_track"), risk = P.filter((p) => p.status === "at_risk");
  const weakest = [...P].sort((a, b) => a.progress - b.progress)[0] ?? null;
  const horizons = sec("horizon");
  const nowIdx = Math.max(0, horizons.findIndex((h) => (h.extra as { now?: boolean }).now));
  const now = horizons[nowIdx], next = horizons[nowIdx + 1];
  const vote = ds.find((d) => d.status === "proposed" && /budget/i.test(d.title)) ?? null;
  const breached = guards.filter((g) => g.status === "breached"), noData = guards.filter((g) => g.status === "no_data");
  const wtpBad = wtp.filter((w) => w.status === "off_track" || w.status === "at_risk");

  // What changed recently: the latest key-result check-ins with a value, against the one before.
  const feed = cks.filter((c) => c.targetType === "key_result" && c.value !== null).filter((c, i, all) => all.findIndex((x) => x.targetId === c.targetId) === i).slice(0, 5).flatMap((c) => {
    const k = plan.keyResults.find((x) => x.id === c.targetId); if (!k) return [];
    const prev = cks.find((x) => x.targetId === c.targetId && x.createdAt < c.createdAt && x.value !== null);
    return [{ id: c.id, krId: k.id, name: k.name, unit: k.unitLabel, from: prev?.value ?? k.baseline, to: c.value!, note: c.note, by: c.authorId, at: c.createdAt.toISOString().slice(0, 10) }];
  });

  const inis = plan.initiatives;
  return {
    today,
    para: { customers: sec("wtp")[0]?.text ?? "", countries: sec("wtp")[1]?.text ?? "", how: sec("htw").map((i) => i.key), horizon: now?.key ?? "" },
    feed,
    tiles: {
      pillars: { avg: P.length ? Math.round(P.reduce((a, p) => a + p.progress, 0) / P.length) : 0, n: P.length, off: off.length, risk: risk.length, weakest: weakest ? { name: weakest.name, p: weakest.progress } : null, status: off.length ? "off_track" : risk.length ? "at_risk" : "on_track" },
      wtp: { held: wtp.filter((w) => w.status !== "off_track").length, n: wtp.length, behind: wtpBad.map((w) => w.key), status: wtpBad.some((w) => w.status === "off_track") ? "off_track" : wtpBad.length ? "at_risk" : "on_track" },
      htw: { proven: htw.filter((h) => h.status === "proven").length, n: htw.length, open: htw.filter((h) => h.status !== "proven").map((h) => h.key) },
      horizon: { name: now?.key ?? "—", used: now ? timeUsed((now.extra as { time?: string }).time ?? "", today) : 0, budget: now?.value ?? "", next: next?.key ?? null, vote: vote?.title ?? null },
      guards: { breached: breached.map((g) => ({ key: g.key, now: g.now, limit: g.value })), noData: noData.length },
    },
    attention: { pillar: off[0]?.name ?? null, guard: breached[0]?.key ?? null, vote: vote?.title ?? null },
    badges: { pillars: off.length, guards: breached.length },
    initiatives: { n: inis.length, delayed: inis.filter((i) => i.status === "delayed").length },
    status, evidence,
  };
}
export type FoundationOverviewVM = Awaited<ReturnType<typeof foundationOverviewVM>>;
