"use client";
import { ContentBox } from "../ContentBox";
import { Button } from "../Button";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { applyFramework } from "@/lib/db/strategyActions";

export type Pack = { key: string; name: string; tag: string; description: string; levels: Record<string, [string, string]>; meetings: string[]; scorecard: string };

/** Settings › Frameworks: switch the framework pack. Level names change everywhere; no data is deleted. */
export function FrameworksView({ packs, current, canEdit }: { packs: Pack[]; current: string; canEdit: boolean }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const order = ["ambition", "pillar", "obj", "kr", "ini", "task"];
  return (
    <ContentBox boxKey="frameworks" title={t("fw.box")} sub={t("fw.sub")}>
      <div className="grid grid-cols-2 gap-4 pt-2">
        {packs.map((p) => {
          const on = p.key === current;
          return (
            <article key={p.key} data-pack={p.key} className={`flex flex-col gap-3 rounded-box border p-5 ${on ? "border-2 border-navy" : "border-bd"}`}>
              <div className="flex items-start justify-between gap-3">
                <div><b className="text-[18px] text-ink">{p.name}</b>{p.tag && <div className="text-[13.5px] text-mut">{p.tag}</div>}</div>
                {on ? <span className="rounded-btn bg-navy px-2.5 py-1 text-[13px] font-bold text-white">{t("fw.active")}</span>
                  : canEdit && <Button onClick={() => run(() => applyFramework(slug, p.key))} aria-label={`${t("fw.use")} ${p.name}`}>{t("fw.use")}</Button>}
              </div>
              <p className="m-0 text-[14.5px] leading-relaxed text-t2">{p.description}</p>
              <div className="flex flex-wrap items-center gap-1.5">{order.filter((k) => p.levels[k]).map((k, i) => <span key={k} className="flex items-center gap-1.5">{i > 0 && <span className="text-mut">›</span>}<span className="rounded bg-soft px-2 py-0.5 text-[13px] font-semibold text-t2">{p.levels[k]![0]}</span></span>)}
                {p.levels.kpi && <span className="rounded px-2 py-0.5 text-[13px] font-semibold" style={{ background: "var(--st-on-bg)", color: "var(--st-on-tx)" }}>+ {p.levels.kpi[1]}</span>}</div>
              <div className="text-[13.5px] text-t2"><b className="text-ink">{t("fw.meetings")}:</b> {p.meetings.join(" · ")} · <b className="text-ink">{t("fw.scorecard")}:</b> {p.scorecard}</div>
            </article>
          );
        })}
      </div>
    </ContentBox>
  );
}
