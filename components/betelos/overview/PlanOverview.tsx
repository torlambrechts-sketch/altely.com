"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { OverviewRow, OverviewMore, OverviewPanel, LegendItem } from "./OverviewBox";
import { WeekBars, PaceLine, BarList, CountBars, KeyTiles, MiniList } from "./Charts";
import { useT } from "../Strings";
import { useItem } from "../drawer/useItem";
import type { PlanOverviewVM } from "@/lib/db/planOverview";

const tk = (s: string) => ({ on_track: "on", at_risk: "risk", off_track: "off", completed: "done", not_started: "ns" } as Record<string, string>)[s] ?? "ns";

/** Plan overview (prototype planOverview, ovMorePlan): Check-ins per week, Plan delivered vs pace, Progress by pillar; double size adds Key numbers, Initiatives by status, Urgent tasks, Most important. */
export function PlanOverview({ vm }: { vm: PlanOverviewVM }) {
  const t = useT();
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const { open } = useItem();
  const pillar = params.get("pillar");
  const pick = (id: string) => { const q = new URLSearchParams(params); if (pillar === id) q.delete("pillar"); else q.set("pillar", id); router.replace(`${path}?${q}`, { scroll: false }); };
  const d = vm.delivered;
  const exp = d.expected[d.expected.length - 1]!;
  const date = (x: string) => new Date(x).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const n = vm.more.numbers;
  const panels = [
    <OverviewPanel key="weeks" title={t("ov.checkIns")} aside={<><LegendItem color="var(--ov-on)" label={t("status.on_track")} /><LegendItem color="var(--ov-risk)" label={t("status.at_risk")} /><LegendItem color="var(--ov-off)" label={t("status.off_track")} /></>}>
      <WeekBars weeks={vm.weekly} label={t("ov.checkIns")} title={(w) => t("ov.weekTip", { n: w.index, on: w.on, risk: w.risk, off: w.off })} />
    </OverviewPanel>,
    <OverviewPanel key="pace" title={t("ov.delivered")} aside={<><LegendItem color="var(--ov-line)" label={t("ov.actual", { n: vm.summary.progress })} /><LegendItem color="var(--ov-pace)" dashed label={t("ov.expected", { n: exp })} /></>}
      footer={<span data-testid="pace-footer">{d.behind > 0 ? t("ov.behind", { n: d.behind }) : t("ov.onPace")}</span>}>
      <PaceLine actual={d.actual} expected={d.expected} label={t("ov.delivered")} title={(i) => t("ov.paceTip", { n: d.weeks[i]!.index, a: d.actual[i] ?? "—", e: d.expected[i]! })} />
    </OverviewPanel>,
    <OverviewPanel key="pillars" title={t("ov.byPillar")}>
      <BarList rows={vm.pillars.map((p) => ({ id: p.id, name: p.name, value: p.progress, color: `var(--st-${tk(p.status)}-dot)`, pressed: pillar === p.id }))} onPick={pick} pickLabel={(name, v) => t("ov.filterTo", { name, n: v })} pickHint={t("ov.filterHint")} />
    </OverviewPanel>,
  ];
  const more = [
    <OverviewPanel key="numbers" title={t("ov.keyNumbers")}>
      <KeyTiles tiles={[
        { label: t("ov.n.objectives"), value: String(n.objectives) },
        { label: t("ov.n.krsOn"), value: `${n.krsOn}/${n.krs}`, tone: "good" },
        { label: t("ov.n.delayed"), value: String(n.delayed), tone: n.delayed ? "warn" : undefined },
        { label: t("ov.n.overdue"), value: String(n.overdue), tone: n.overdue ? "warn" : undefined },
        { label: t("ov.n.highRisks"), value: String(n.highRisks), tone: n.highRisks ? "warn" : undefined },
        { label: t("ov.n.toVote"), value: String(n.toVote) },
      ]} />
    </OverviewPanel>,
    <OverviewPanel key="status" title={t("ov.byStatus")}>
      <CountBars rows={vm.more.byStatus.map((s) => ({ id: s.status, name: t(`iniStatus.${s.status}`), n: s.n, color: `var(--ov-ini-${s.status})` }))} />
    </OverviewPanel>,
    <OverviewPanel key="urgent" title={t("ov.urgent")} aside={vm.more.urgent.more ? t("ov.more", { n: vm.more.urgent.more }) : undefined}>
      {vm.more.urgent.items.length ? <MiniList onOpen={open} items={vm.more.urgent.items.map((x) => ({ key: x.key, name: x.name, meta: `${date(x.due)} · ${x.owner}`, color: "var(--ov-warn)" }))} /> : <span className="text-[13.5px] text-on-navy-2">{t("ov.nothing")}</span>}
    </OverviewPanel>,
    <OverviewPanel key="important" title={t("ov.important")} aside={vm.more.important.more ? t("ov.more", { n: vm.more.important.more }) : undefined}>
      {vm.more.important.items.length ? <MiniList items={vm.more.important.items.map((x) => ({ key: x.key, name: x.name, meta: x.kind === "risk" ? t("ov.riskScore", { n: x.score }) : t("ov.toVote"), color: x.kind === "risk" ? "var(--ov-off)" : "var(--ov-risk)" }))} /> : <span className="text-[13.5px] text-on-navy-2">{t("ov.nothing")}</span>}
    </OverviewPanel>,
  ];
  return <><OverviewRow>{panels}</OverviewRow><OverviewMore>{more}</OverviewMore></>;
}
