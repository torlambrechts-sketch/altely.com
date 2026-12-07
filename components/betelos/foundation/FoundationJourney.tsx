"use client";
import { useT } from "../Strings";
import { cn } from "../cn";
import type { Horizon, Ambition } from "@/lib/domain/foundation";

const card = "flex min-h-[150px] flex-col gap-1.5 rounded-box border p-4";
const eyebrow = "text-[12px] font-extrabold uppercase tracking-[.1em]";

/** Foundation overview (prototype vFoundation hero): vision and purpose, past → now → next → summit, and the values we travel by. */
export function FoundationJourney({ vision, purpose, horizons, ambition, values, j }: {
  vision: string; purpose: string; horizons: Horizon[]; ambition: Ambition[]; values: { id: string; key: string }[];
  j: { nowIndex: number; baseYear: string | number | null; summitYear: string | number | null };
}) {
  const t = useT();
  return (
    <div data-testid="foundation-journey">
      <span className={cn(eyebrow, "text-on-navy")}>{t("fnd.vision")} {j.summitYear ?? ""}</span>
      <div className="mt-2 grid grid-cols-[1.6fr_1fr] gap-10">
        <p className="m-0 text-[28px] font-bold leading-tight">{vision}</p>
        <p className="m-0 text-[15px] text-on-navy-2"><b className="text-white">{t("fnd.purpose")}</b> · {purpose}</p>
      </div>
      <div className="mt-6 grid gap-3" style={{ gridTemplateColumns: `repeat(${horizons.length + 1}, minmax(0,1fr))` }}>
        <div className={cn(card, "border-white/25")}>
          <span className={cn(eyebrow, "text-on-navy")}>{t("fnd.past", { year: j.baseYear ?? "" })}</span>
          <b className="text-[17px]">{t("fnd.pastTitle")}</b>
          {ambition.map((a) => <span key={a.label} className="text-[14px] text-on-navy-2">{a.baseLabel} {a.label}</span>)}
        </div>
        {horizons.map((h, i) => {
          const now = i === j.nowIndex, last = i === horizons.length - 1;
          const kicker = last ? t("fnd.summit") : now ? t("fnd.now") : i > j.nowIndex ? t("fnd.next") : "";
          return (
            <div key={h.id} className={cn(card, now ? "border-white bg-white text-ink" : "border-white/25")}>
              <span className={cn(eyebrow, now ? "text-[var(--st-on-tx)]" : "text-on-navy")}>{kicker} · {h.name} · {h.time}</span>
              <b className="text-[17px]">{last ? ambition.map((a) => a.targetLabel).join(" · ") : h.focus}</b>
              <span className={cn("text-[14px]", now ? "text-t2" : "text-on-navy-2")}>{last ? ambition.map((a) => a.label).join(", ") : t("fnd.budget", { b: h.budget })}</span>
              {now && <span className="mt-auto text-[13px] text-mut">{ambition.map((a) => a.currentLabel).join(" · ")}</span>}
            </div>
          );
        })}
      </div>
      <div className="mt-5 flex items-center gap-3 border-t border-white/20 pt-4">
        <span className={cn(eyebrow, "text-on-navy")}>{t("fnd.travel")}</span>
        {values.map((v) => <span key={v.id} className="rounded-md border border-white/40 px-2.5 py-1 text-[14px] font-semibold">{v.key}</span>)}
      </div>
    </div>
  );
}
