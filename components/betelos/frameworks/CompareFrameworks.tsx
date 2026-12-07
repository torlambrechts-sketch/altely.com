"use client";
import { Fragment, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { ViewSwitch } from "../ViewSwitch";
import { DataTable, type Column } from "../DataTable";
import { useT } from "../Strings";
import { FrameworkWheel } from "../charts/FrameworkWheel";
import { RhythmWheel } from "../charts/RhythmWheel";
import { FrameworkFlow } from "../charts/FrameworkFlow";
import { ALL_LEVELS, COMPARE_VIEWS, LEVELS, PERSPECTIVE_COUNT, differences, type CompareView, isHidden, isRenamed, itemsToReview, name, renamedCount, type DiffRow, type FwPack, type LevelCounts, type LevelOrKpi } from "@/lib/domain/frameworks";
import { cn } from "../cn";


/** Compare overview (mockup FW00, navy part): every framework's chain side by side, level by level, with the meetings each adds. */
export function FrameworkLineup({ packs, base, org }: { packs: FwPack[]; base: FwPack; org: string }) {
  const t = useT();
  return (
    <div data-testid="framework-lineup">
      <div className="mb-3.5 flex flex-wrap items-center gap-3.5 text-[13px] text-on-navy-2">
        <span className="max-w-[900px] text-[14.5px]">{t("fwc.lineupTx", { org })}</span>
        <span className="ml-auto flex gap-3.5">
          <span className="inline-flex items-center gap-1.5"><i className="h-3 w-[18px] rounded-[3px] bg-white" style={{ boxShadow: "inset 0 0 0 2px var(--fw-renamed)" }} />{t("fwc.legend.diff")}</span>
          <span className="inline-flex items-center gap-1.5"><i className="h-3 w-[18px] rounded-[3px] border-[1.5px] border-dashed border-white/60" />{t("fwc.legend.hidden")}</span>
          <span className="inline-flex items-center gap-1.5"><i className="h-3 w-[18px] rounded-[3px] bg-white" />{t("fwc.legend.same")}</span>
        </span>
      </div>
      <div className="grid gap-x-2.5 gap-y-1.5" style={{ gridTemplateColumns: `120px repeat(${packs.length}, minmax(0, 1fr))` }}>
        <span />
        {packs.map((p) => <div key={p.key} className="px-1"><b className="text-[15px]">{p.name}</b><div className="text-[12px] text-on-navy-2">{p.tag}</div></div>)}
        {ALL_LEVELS.map((l) => (
          <Fragment key={l}>
            {l === "kpi" && <span className="col-span-full my-1 border-t border-white/20" />}
            <span className="self-center text-[12px] font-bold uppercase tracking-[.06em] text-on-navy-2">{name(base, l)}<div className="text-[12px] font-normal normal-case tracking-normal">{t(`fwc.lv.${l}`)}</div></span>
            {packs.map((p) => isHidden(p, l)
              ? <div key={p.key} data-cell={`${p.key}-${l}`} data-hidden className="rounded-btn border-[1.5px] border-dashed border-white/45 px-2.5 py-1.5 text-[13px] text-on-navy-2"><s>{name(p, l)}</s><div className="text-[11px] font-bold tracking-[.06em]">{t("fwc.hiddenTags").toUpperCase()}</div></div>
              : l === "kpi"
                ? <div key={p.key} data-cell={`${p.key}-${l}`} className="rounded-btn border border-white/40 bg-white/10 px-2.5 py-1.5 text-[13.5px]"><b>{name(p, l)}</b><div className="text-[12px] text-on-navy-2">{t("fwc.scorecard", { cadence: t(`fwc.cad.${p.cadence}`).toLowerCase() })}</div></div>
                : <div key={p.key} data-cell={`${p.key}-${l}`} data-renamed={isRenamed(p, base, l) || undefined} className="rounded-btn bg-white px-2.5 py-1.5 text-[13.5px] text-ink" style={isRenamed(p, base, l) ? { boxShadow: "inset 0 0 0 2px var(--fw-renamed)" } : undefined}><b>{name(p, l)}</b>{l === "pillar" && p.grouping === "perspective" && <div className="text-[11.5px] text-mut">{t("fwc.perspectives", { n: PERSPECTIVE_COUNT })}</div>}</div>)}
          </Fragment>
        ))}
        <span className="col-span-full my-1 border-t border-white/20" />
        <span className="text-[12px] font-bold uppercase tracking-[.06em] text-on-navy-2">{t("fwc.meetingsAdded")}</span>
        {packs.map((p) => (
          <div key={p.key} className="flex flex-col gap-1">
            {p.rhythm.length ? p.rhythm.map((m) => <span key={m.name} className="block border-l-2 border-white/50 pl-2 text-[12.5px] leading-snug"><b>{m.name}</b><span className="block text-on-navy-2">{t(`fwc.cad.${m.cadence}`)} · {t("fwc.rhythm.min", { n: m.minutes })}</span></span>)
              : <span className="text-[12.5px] text-on-navy-2">{t("fwc.v.none")}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

const Key = ({ swatch, text }: { swatch: React.ReactNode; text: string }) => <span className="flex items-center gap-2.5 text-[13.5px]">{swatch}{text}</span>;
const Notes = ({ title, items }: { title: string; items: string[] }) => (
  <div><h3 className="m-0 mb-2 text-[13px] uppercase tracking-[.08em] text-mut">{title}</h3><ul className="m-0 flex list-disc flex-col gap-1.5 pl-[18px] text-[14px] leading-snug">{items.map((x) => <li key={x}>{x}</li>)}</ul></div>
);
const Legend = ({ children }: { children: React.ReactNode }) => <div className="mt-2 grid grid-cols-3 gap-7 border-t border-bd-2 px-1 pt-4">{children}</div>;

/** Compare frameworks content box: Table (differences at a glance), Wheel, Rhythm wheel and Data flow, switched with the one ViewSwitch (?view=). */
export function CompareFrameworks({ packs, base, counts, org, view: initial }: { packs: FwPack[]; base: FwPack; counts: LevelCounts; org: string; view: CompareView }) {
  const t = useT();
  // All four views use the same data, so switching is instant; the URL keeps ?view= for links and reloads.
  const path = usePathname(), sp = useSearchParams();
  const [view, setView] = useState<CompareView>(initial);
  const go = (v: string) => { const q = new URLSearchParams(sp.toString()); q.set("view", v); setView(v as CompareView); window.history.replaceState(null, "", `${path}?${q}`); };
  const sw = (bg: string, extra = "") => <i className={cn("h-3.5 w-[22px] flex-none rounded-[3px]", extra)} style={{ background: bg }} />;
  const rows = differences(packs, base, counts, t);
  const cols: Column<DiffRow>[] = [
    { key: "label", header: "", width: "170px", cell: (r) => <b className="text-t2">{t(`fwc.row.${r.key}`)}</b> },
    ...packs.map((p, i): Column<DiffRow> => ({ key: p.key, header: p.name, cell: (r) => <span data-same={r.values[i]!.same || undefined} className={r.values[i]!.same ? "text-mut" : "font-semibold text-ink"}>{r.values[i]!.text}</span> })),
  ];
  const titles: Record<CompareView, [string, string]> = {
    table: [t("fwc.diff"), t("fwc.diffSub")], wheel: [t("fwc.wheel.title"), t("fwc.wheel.lead")],
    rhythm: [t("fwc.rhythm.title"), t("fwc.rhythm.lead")], flow: [t("fwc.flow.title", { org }), t("fwc.flow.lead")],
  };
  return (
    <ContentBox boxKey="fw-compare" title={titles[view][0]} sub={titles[view][1]}
      bar={<div className="py-1.5"><ViewSwitch label={t("fwc.views")} value={view} onChange={go} options={COMPARE_VIEWS.map((v) => ({ value: v, label: t(`fwc.view.${v}`) }))} /></div>}>
      {view === "table" && <DataTable label={t("fwc.diff")} columns={cols} rows={rows} rowKey={(r) => r.key} />}
      {view === "wheel" && <>
        <div className="mx-auto max-w-[900px] py-3"><FrameworkWheel packs={packs} base={base} counts={counts} org={org} /></div>
        <Legend>
          <div className="flex flex-col gap-2">{LEVELS.map((l) => <Key key={l} swatch={sw(`var(--fw-ring-${l})`)} text={t("fwc.wheel.ring", { level: name(base, l) })} />)}</div>
          <div className="flex flex-col gap-2">
            <Key swatch={<i className="mx-1.5 h-2.5 w-2.5 rounded-full border-[1.5px] border-navy bg-white" />} text={t("fwc.wheel.renamed")} />
            <Key swatch={sw("repeating-linear-gradient(45deg, var(--ibd) 0 3px, var(--hatch-b) 3px 7px)")} text={t("fwc.wheel.hidden")} />
            <Key swatch={sw("var(--navy)")} text={t("fwc.wheel.band")} />
          </div>
          <Notes title={t("fwc.howTo")} items={[t("fwc.wheel.how1"), t("fwc.wheel.how2")]} />
        </Legend>
      </>}
      {view === "rhythm" && <>
        <div className="mx-auto max-w-[900px] py-3"><RhythmWheel packs={packs} /></div>
        <Legend>
          <div className="flex flex-col gap-2">
            <Key swatch={<i className="h-4 w-4 rounded-full" style={{ background: "var(--fw-opp)" }} />} text={t("fwc.rhythm.meeting")} />
            <Key swatch={<i className="h-3.5 w-3.5 rounded border-[2.5px]" style={{ borderColor: "var(--fw-opp)" }} />} text={t("fwc.rhythm.scorecard")} />
          </div>
          <Notes title={t("fwc.howTo")} items={[t("fwc.rhythm.how1"), t("fwc.rhythm.how2")]} />
          <Notes title={t("fwc.changesOnApply")} items={[t("fwc.rhythm.ch1"), t("fwc.rhythm.ch2")]} />
        </Legend>
      </>}
      {view === "flow" && <>
        <div className="grid grid-cols-2 gap-3.5 pt-2">
          {packs.filter((p) => p.key !== base.key).map((p) => {
            const hidden = p.hide.map((l) => `${name(p, l as LevelOrKpi, true)} (${counts[l as LevelOrKpi]})`).join(", ");
            const foot = hidden ? t("fwc.flow.keptTags", { names: hidden }) : p.grouping === "perspective" ? t("fwc.flow.toMap", { n: counts.obj }) : t("fwc.flow.allKept", { n: Object.values(counts).reduce((s, n) => s + n, 0) });
            return (
              <article key={p.key} className="rounded-box border border-bd px-4 py-3.5">
                <div className="mb-1 flex items-center gap-2"><i className="h-3 w-3 rounded-[3px]" style={{ background: `var(--fw-${p.key}, var(--navy))` }} /><b className="text-[16px]">{p.name}</b>
                  <span className="ml-auto text-[13px] text-t2">{t("fwc.flow.meta", { r: renamedCount(p, base), n: itemsToReview(p, counts) })}</span></div>
                <FrameworkFlow p={p} base={base} counts={counts} />
                <div className="text-[13px] text-t2">{t("fwc.flow.nothingLost")} {foot}</div>
              </article>
            );
          })}
          <article className="flex flex-col justify-center gap-2 rounded-box border border-dashed border-bd p-4 text-[14px] text-t2">
            <b className="text-[16px] text-ink">{t("fwc.flow.today", { org })}</b>
            <span>{LEVELS.concat([]).map((l) => `${counts[l]} ${name(base, l, counts[l] !== 1).toLowerCase()}`).join(" · ")} · {counts.kpi} {name(base, "kpi", true)}</span>
            <span>{t("fwc.flow.todayTx")}</span>
          </article>
        </div>
        <Legend>
          <div className="flex flex-col gap-2">
            <Key swatch={sw("color-mix(in srgb, var(--fw-flow-same) 30%, transparent)")} text={t("fwc.flow.same")} />
            <Key swatch={sw("color-mix(in srgb, var(--fw-renamed-bd) 30%, transparent)")} text={t("fwc.flow.renamed")} />
            <Key swatch={sw("color-mix(in srgb, var(--fw-flow-hidden) 20%, transparent)", "border border-dashed border-mut")} text={t("fwc.flow.hidden")} />
          </div>
          <Notes title={t("fwc.howTo")} items={[t("fwc.flow.how1", { org }), t("fwc.flow.how2")]} />
          <span />
        </Legend>
      </>}
    </ContentBox>
  );
}
