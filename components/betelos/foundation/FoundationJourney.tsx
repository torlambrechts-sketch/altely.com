"use client";
import { inApp } from "../nav";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useApp, useT } from "../Strings";
import { cn } from "../cn";
import { OverviewMore, OverviewPanel } from "../overview/OverviewBox";
import { JourneyRoad, KeyTiles, MiniList } from "../overview/Charts";
import type { Horizon, Ambition } from "@/lib/domain/foundation";

const card = "flex min-h-[150px] flex-col gap-1.5 rounded-box border p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-white";
const eyebrow = "text-[12px] font-extrabold uppercase tracking-[.1em]";

/** Foundation overview (prototype fndJourney + fndOv): vision and purpose, the road from baseline to summit, the stops as cards, how we travel; double size adds key numbers, horizons, guardrails and values. */
export function FoundationJourney({ vision, purpose, horizons, ambition, values, guardrails, j, way, initiatives, counts }: {
  vision: string; purpose: string; horizons: Horizon[]; ambition: Ambition[]; values: { id: string; key: string; text: string }[]; guardrails: { id: string; key: string; value: string }[];
  j: { nowIndex: number; baseYear: string | number | null; summitYear: string | number | null }; way: number;
  initiatives: { n: number; delayed: number }; counts: { pillars: number; objectives: number; krs: number };
}) {
  const t = useT();
  const { slug } = useApp();
  const router = useRouter(); const path = usePathname(); const params = useSearchParams();
  const tab = (v: string) => { const q = new URLSearchParams(params); q.set("tab", v); router.replace(`${path}?${q}`, { scroll: false }); };
  const go = (to: string) => router.push(`/${slug}/${inApp(path, slug, to)}`);
  const now = j.nowIndex + 1; // stop index on the road: 0 = past baseline
  const lower = (s: string) => (s && !/^[A-Z]{2}/.test(s) ? s[0]!.toLowerCase() + s.slice(1) : s);
  return (
    <div data-testid="foundation-journey">
      <div className="grid grid-cols-[1.6fr_1fr] gap-10">
        <div><span className={cn(eyebrow, "text-on-navy")}>{t("fnd.vision")} {j.summitYear ?? ""}</span><p className="m-0 mt-2 text-[28px] font-bold leading-tight">{vision}</p></div>
        <p className="m-0 self-end text-[15px] text-on-navy-2"><b className="text-white">{t("fnd.purpose")}</b> · {purpose}</p>
      </div>
      <JourneyRoad stops={horizons.length + 1} now={now} pin={t("fnd.youAreHere", { name: horizons[j.nowIndex]?.name ?? "" })} label={t("fnd.roadLabel", { stops: horizons.map((h) => h.name).join(", ") })} />
      <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${horizons.length + 1}, minmax(0,1fr))` }}>
        <button type="button" onClick={() => tab("horizons")} className={cn(card, "border-white/25 hover:bg-white/5")}>
          <span className={cn(eyebrow, "text-on-navy")}>{t("fnd.past", { year: j.baseYear ?? "" })}</span>
          <b className="text-[17px]">{t("fnd.pastTitle")}</b>
          {ambition.map((a) => <span key={a.label} className="text-[14px] text-on-navy-2">{a.baseLabel} {lower(a.label)}</span>)}
        </button>
        {horizons.map((h, i) => {
          const isNow = i === j.nowIndex, last = i === horizons.length - 1;
          const kicker = last ? t("fnd.summit") : isNow ? t("fnd.now") : i > j.nowIndex ? t("fnd.next") : "";
          return (
            <button type="button" key={h.id} data-stop={isNow ? "now" : last ? "summit" : undefined} onClick={() => (isNow ? go("strategy/plan") : tab("horizons"))}
              className={cn(card, isNow ? "border-white bg-white text-ink hover:bg-white/95" : last ? "border-[var(--summit)] hover:bg-white/5" : "border-white/25 hover:bg-white/5")}>
              <span className={cn(eyebrow, isNow ? "text-[var(--st-on-tx)]" : last ? "text-[var(--summit)]" : "text-on-navy")}>{kicker} · {h.name} · {h.time}</span>
              <b className="text-[17px]">{last ? ambition.map((a) => a.targetLabel).join(" · ") : h.focus}</b>
              <span className={cn("text-[14px]", isNow ? "text-t2" : "text-on-navy-2")}>{last ? ambition.map((a, k) => (k ? lower(a.label) : a.label)).join(", ") : t("fnd.budget", { b: h.budget })}</span>
              {isNow && <>
                <span className="text-[13px] text-t2">{ambition.map((a) => a.currentLabel).join(" · ")}</span>
                <span className="mt-auto block h-1.5 w-full rounded-full bg-[var(--track)]"><i className="block h-full rounded-full bg-[var(--st-on-dot)]" style={{ width: `${way}%` }} /></span>
                <span className="text-[13px] text-mut">{t("fnd.wayToAmbition", { n: way })}</span>
              </>}
            </button>
          );
        })}
      </div>
      <div className="mt-5 flex items-center gap-3 border-t border-white/20 pt-4">
        <span className={cn(eyebrow, "text-on-navy")}>{t("fnd.travel")}</span>
        {values.map((v) => <span key={v.id} title={v.text} className="rounded-md border border-white/40 px-2.5 py-1 text-[14px] font-semibold">{v.key}</span>)}
        <button type="button" onClick={() => go("strategy/plan")} className="ml-auto text-[14px] text-on-navy-2 hover:text-white hover:underline">
          {t(initiatives.delayed ? "fnd.movingDelayed" : "fnd.moving", { n: initiatives.n, d: initiatives.delayed })}
        </button>
      </div>
      <OverviewMore>{[
        <OverviewPanel key="n" title={t("ov.keyNumbers")}><KeyTiles tiles={[
          { label: t("fnd.tab.pillars"), value: String(counts.pillars) }, { label: t("drawer.level.objective"), value: String(counts.objectives) }, { label: t("drawer.level.key_result"), value: String(counts.krs) },
          { label: t("fnd.currentHorizon"), value: horizons[j.nowIndex]?.name ?? "—" }, { label: t("fnd.values"), value: String(values.length) }, { label: t("fnd.guardrails"), value: String(guardrails.length) },
        ]} /></OverviewPanel>,
        <OverviewPanel key="h" title={t("fnd.horizons")}><MiniList onOpen={() => tab("horizons")} items={horizons.map((h, i) => ({ key: h.id, name: i === j.nowIndex ? t("fnd.hereName", { name: h.name }) : h.name, meta: `${h.time} · ${h.budget}`, color: i === j.nowIndex ? "var(--ov-good)" : "var(--ov-risk)" }))} /></OverviewPanel>,
        <OverviewPanel key="g" title={t("fnd.guardrails")}><MiniList onOpen={() => tab("values")} items={guardrails.map((g) => ({ key: g.id, name: g.key, meta: g.value, color: "var(--ov-effort)" }))} /></OverviewPanel>,
        <OverviewPanel key="v" title={t("fnd.values")}><MiniList onOpen={() => tab("values")} items={values.map((v) => ({ key: v.id, name: v.key, meta: v.text, color: "var(--ov-risk)" }))} /></OverviewPanel>,
      ]}</OverviewMore>
    </div>
  );
}
