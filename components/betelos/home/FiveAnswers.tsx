"use client";
import { ContentBox } from "../ContentBox";
import { useT } from "../Strings";
import type { fiveAnswers } from "@/lib/domain/fiveAnswers";

type Five = ReturnType<typeof fiveAnswers>;
const DOT = { on_track: "on", at_risk: "risk", off_track: "off", completed: "done", not_started: "ns" } as const;

/** Navy "Five answers" box (prototype orgOv): status now + four lists, scoped to the selected unit. */
export function FiveAnswers({ d, boxKey, title }: { d: Five; boxKey: string; title: string }) {
  const t = useT();
  const s = d.status;
  const tiles = [
    { v: `${s.progress} %`, l: t("five.delivered") },
    { v: `${s.onTrack} / ${s.total}`, l: t("plan.ov.krsOnTrack") },
    { v: s.attention, l: t("plan.ov.attention") },
    { v: s.delayed, l: t("health.tile.delayed") },
    { v: `${s.kpisOnTarget} / ${s.kpis}`, l: t("health.tile.kpis") },
  ];
  const col = (key: string, items: Five["atRisk"]) => (
    <section key={key} data-answer={key} className="min-w-0">
      <h3 className="mb-2 flex items-baseline justify-between text-[12px] font-extrabold uppercase tracking-[.1em] text-on-navy">
        {t(`five.${key}`)}{items.length > 4 && <span className="font-normal normal-case tracking-normal text-on-navy-2">{t("five.more", { n: items.length - 4 })}</span>}
      </h3>
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
        {items.slice(0, 4).map((x) => (
          <li key={`${x.kind}-${x.id}`} className="grid grid-cols-[10px_1fr] gap-2">
            <i className="mt-1.5 h-2.5 w-2.5 rounded-full" style={{ background: `var(--st-${DOT[x.status]}-dot)` }} />
            <span className="min-w-0"><b className="block text-[14.5px] font-semibold">{x.title}</b><span className="text-[13px] text-on-navy-2">{t(x.detail.key, { ...x.detail.vars, status: x.detail.vars.statusKey ? t(String(x.detail.vars.statusKey)) : "" })}</span></span>
          </li>
        ))}
        {!items.length && <li className="text-[13.5px] text-on-navy-2">{t("five.none")}</li>}
      </ul>
    </section>
  );
  return (
    <ContentBox navy boxKey={boxKey} title={title}>
      <div data-testid="five-answers">
        <div className="mb-5 grid grid-cols-5 border-b border-white/20 pb-4">
          {tiles.map((x) => <div key={x.l} className="border-white/25 px-4 first:pl-1 [&:not(:last-child)]:border-r"><div className="text-[26px] font-bold leading-tight">{x.v}</div><div className="text-[13.5px] text-on-navy-2">{x.l}</div></div>)}
        </div>
        <div className="grid grid-cols-4 gap-6">
          {col("atRisk", d.atRisk)}{col("effort", d.effort)}{col("change", d.change)}{col("forward", d.forward)}
        </div>
      </div>
    </ContentBox>
  );
}
