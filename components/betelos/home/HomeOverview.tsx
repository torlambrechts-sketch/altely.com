"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useApp, useT } from "../Strings";
import { useItem } from "../drawer/useItem";
import { OverviewBox, OverviewPanel } from "../overview/OverviewBox";
import { BarList, MiniList } from "../overview/Charts";
import type { HomeOverview as Ov, OvRow } from "@/lib/domain/homeDash";
import type { Status } from "@/lib/domain/enums";

const DOT: Record<OvRow["tone"], string> = { off: "var(--ov-off)", risk: "var(--ov-effort)", change: "var(--ov-change)", ok: "var(--ov-ini-completed)", info: "var(--ov-risk)" };
const STAT: Record<string, string> = { off: "var(--ov-off)", risk: "var(--ov-effort)", ok: "var(--ov-good)" };
const COL: Record<string, OvRow["tone"]> = { atRisk: "off", effort: "risk", change: "change", forward: "ok" };
const ROUTES: Record<string, string> = { mywork: "my-work", plan: "strategy/plan", checkins: "strategy/check-ins", kpis: "strategy/health", decide: "meetings/actions?status=proposed", actions: "meetings/actions", foundation: "strategy/foundation", meetings: "meetings", map: "map/plans", sprints: "work/sprints" };

/** Go to a page by its short name (or a path under the org). */
export function useGo() {
  const router = useRouter();
  const { slug } = useApp();
  return (where: string) => router.push(`/${slug}/${ROUTES[where] ?? where}`);
}

/** Dashboard tab in the URL (?dtab=), first tab by default (prototype S.hdtab). */
export function useDashTab<T extends string>(tabs: readonly T[]): [T, (v: string) => void] {
  const router = useRouter(); const path = usePathname(); const params = useSearchParams();
  const v = params.get("dtab") as T;
  const tab = tabs.includes(v) ? v : tabs[0]!;
  return [tab, (x: string) => { const q = new URLSearchParams(params); q.set("dtab", x); router.replace(`${path}?${q}`, { scroll: false }); }];
}

/** The navy Home overview (prototype orgOv): status numbers, four answer columns; double size adds pillars, KPIs off target, decisions and actions. */
export function HomeOverview({ boxKey, label, o, pillars, decisions }: { boxKey: string; label: string; o: Ov; pillars: { id: string; name: string; progress: number; status: Status }[]; decisions: { id: string; title: string }[] }) {
  const t = useT();
  const go = useGo();
  const { open } = useItem();
  const act = (r: OvRow) => (r.open ? open(r.open) : r.go ? go(r.go) : undefined);
  const rowText = (r: OvRow) => (r.titleKey ? t(r.titleKey, { name: r.title }) : r.title);
  const meta = (m: OvRow["meta"]) => t(m.key, m.vars);
  const col = (key: "atRisk" | "effort" | "change" | "forward") => {
    const rows = o[key];
    return (
      <div key={key} data-answer={key} className="min-w-0">
        <h3 className="m-0 mb-3 flex items-baseline justify-between gap-2 text-[12px] font-extrabold uppercase tracking-[.1em] text-on-navy">{t(`hd.col.${key}`)}{rows.length > 4 && <span className="font-normal normal-case tracking-normal text-on-navy-2">{t("five.more", { n: rows.length - 4 })}</span>}</h3>
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {rows.slice(0, 4).map((r, i) => (
            <li key={`${r.title}-${i}`}>
              <button type="button" onClick={() => act(r)} className="grid w-full grid-cols-[10px_1fr] gap-2.5 rounded-btn text-left outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white">
                <i aria-hidden className="mt-1.5 h-2.5 w-2.5 rounded-full" style={{ background: DOT[COL[key]!] }} />
                <span className="min-w-0"><b className="block text-[14.5px] font-semibold">{rowText(r)}</b><span className="text-[13px] text-on-navy-2">{meta(r.meta)}</span></span>
              </button>
            </li>
          ))}
          {!rows.length && <li className="text-[13.5px] text-on-navy-2">{t(`hd.empty.${key}`)}</li>}
        </ul>
      </div>
    );
  };
  const five = (
    <div key="five" data-testid="home-overview">
      <div className="mb-5 grid border-b border-white/20 pb-4" style={{ gridTemplateColumns: `repeat(${o.stats.length}, minmax(0,1fr))` }}>
        {o.stats.map((s) => (
          <button key={s.labelKey} type="button" onClick={() => go(s.go)} className="border-white/25 px-4 text-left outline-none first:pl-1 hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-white [&:not(:last-child)]:border-r">
            <div className="text-[26px] font-bold leading-tight" style={{ color: s.tone ? STAT[s.tone] : undefined }}>{s.value}</div>
            <div className="text-[13.5px] text-on-navy-2">{t(s.labelKey, s.labelVars)}</div>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-4 gap-6">{col("atRisk")}{col("effort")}{col("change")}{col("forward")}</div>
      <p className="m-0 mt-5 text-[12.5px] text-on-navy-2">{t("hd.note")}</p>
    </div>
  );
  const list = (rows: OvRow[], empty: string) => rows.length
    ? <MiniList items={rows.map((r, i) => ({ key: r.open ?? `${r.go}:${i}`, name: rowText(r), meta: meta(r.meta), color: DOT[r.tone] }))} onOpen={(k) => { const r = rows.find((x, i) => (x.open ?? `${x.go}:${i}`) === k); if (r) act(r); }} />
    : <span className="text-[13.5px] text-on-navy-2">{t(empty)}</span>;
  const more = [
    <OverviewPanel key="pil" title={t("hd.more.pillars")}><BarList rows={pillars.map((p) => ({ id: p.id, name: p.name, value: p.progress, color: `var(--ov-${p.status === "off_track" ? "off" : p.status === "at_risk" ? "risk" : "on"})` }))} onPick={(id) => open(`pillar:${id}`)} pickLabel={(n, v) => `${n} ${v} %`} /></OverviewPanel>,
    <OverviewPanel key="kpi" title={t("hd.more.kpis")}>{list(o.kpisOff, "hd.empty.kpis")}</OverviewPanel>,
    <OverviewPanel key="dec" title={t("hd.more.decisions")}>{list(decisions.map((x) => ({ title: x.title, meta: { key: "hd.waitingVote", vars: {} }, go: "decide", tone: "change" as const })), "hd.empty.decisions")}</OverviewPanel>,
    <OverviewPanel key="act" title={t("hd.more.actions")}>{list(o.openActions, "hd.empty.actions")}</OverviewPanel>,
  ];
  return <OverviewBox boxKey={boxKey} label={label} panels={[five]} more={more} />;
}
