"use client";
import { useRouter } from "next/navigation";
import { OverviewRow, OverviewPanel } from "../overview/OverviewBox";
import { BarList, MiniList } from "../overview/Charts";
import { useApp, useT } from "../Strings";
import { RISK_CATEGORIES } from "@/lib/domain/enums";
import type { People, PackCard, RiskRow } from "./GovernanceViews";

const short = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** Board packs overview (prototype ov board): packs by status, decisions to vote, next board meetings. */
export function BoardPacksOverview({ packs, toVote, upcoming, people }: { packs: PackCard[]; toVote: { id: string; title: string; by: string | null }[]; upcoming: { id: string; name: string; date: string; days: number }[]; people: People }) {
  const t = useT();
  const { slug } = useApp();
  const router = useRouter();
  const n = (s: string) => packs.filter((p) => p.status === s).length;
  const mx = Math.max(1, n("draft"), n("sent"));
  return (
    <OverviewRow>{[
      <OverviewPanel key="p" title={t("gov.ov.packs")}><BarList rows={(["draft", "sent"] as const).map((s) => ({ id: s, name: t(`gov.packStatus.${s}`), value: (n(s) / mx) * 100, text: String(n(s)), color: s === "draft" ? "var(--ov-warn)" : "var(--ov-good)" }))} /></OverviewPanel>,
      <OverviewPanel key="v" title={t("gov.ov.toVote")}>{toVote.length ? <MiniList items={toVote.map((d) => ({ key: d.id, name: d.title, meta: people[d.by ?? ""]?.name ?? "", color: "var(--ov-warn)" }))} onOpen={() => router.push(`/${slug}/meetings/actions`)} /> : <p className="m-0 text-[13.5px] text-on-navy-2">{t("gov.ov.noVotes")}</p>}</OverviewPanel>,
      <OverviewPanel key="m" title={t("gov.ov.nextBoards")}>{upcoming.length ? <MiniList items={upcoming.map((m) => ({ key: m.id, name: m.name, meta: t("gov.ov.inDays", { date: short(m.date), n: m.days }), color: "var(--ov-on)" }))} onOpen={(id) => router.push(`/${slug}/meetings/${id}`)} /> : <p className="m-0 text-[13.5px] text-on-navy-2">{t("gov.ov.noBoards")}</p>}</OverviewPanel>,
    ]}</OverviewRow>
  );
}

/** Risk register overview (prototype ov risks): open risks by score band, by category, highest risks. */
export function RisksOverview({ risks, people }: { risks: RiskRow[]; people: People }) {
  const t = useT();
  const open = risks.filter((r) => r.status === "open");
  const bands = [{ id: "high", n: open.filter((r) => r.score >= 15).length, color: "var(--ov-off)" }, { id: "medium", n: open.filter((r) => r.score >= 9 && r.score < 15).length, color: "var(--ov-warn)" }, { id: "low", n: open.filter((r) => r.score < 9).length, color: "var(--ov-good)" }];
  const bmx = Math.max(1, ...bands.map((b) => b.n));
  const cats = RISK_CATEGORIES.map((c) => ({ c, n: open.filter((r) => r.category === c).length })).filter((x) => x.n).sort((a, b) => b.n - a.n);
  const cmx = Math.max(1, ...cats.map((x) => x.n));
  return (
    <OverviewRow>{[
      <OverviewPanel key="b" title={t("risk.ov.bands")}><BarList rows={bands.map((b) => ({ id: b.id, name: t(`risk.band.${b.id}`), value: (b.n / bmx) * 100, text: String(b.n), color: b.color }))} /></OverviewPanel>,
      <OverviewPanel key="c" title={t("risk.ov.category")}><BarList rows={cats.map((x) => ({ id: x.c, name: t(`risk.cat.${x.c}`), value: (x.n / cmx) * 100, text: String(x.n), color: "var(--white)" }))} /></OverviewPanel>,
      <OverviewPanel key="h" title={t("risk.ov.highest")}><MiniList items={[...open].sort((a, b) => b.score - a.score).slice(0, 5).map((r) => ({ key: r.id, name: r.name, meta: t("risk.ov.scoreBy", { n: r.score, name: people[r.ownerId ?? ""]?.name ?? "" }), color: r.score >= 15 ? "var(--ov-off)" : "var(--ov-warn)" }))} /></OverviewPanel>,
    ]}</OverviewRow>
  );
}
