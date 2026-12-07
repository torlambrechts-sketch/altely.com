"use client";
import { Fragment } from "react";
import { useT } from "../Strings";
import { Icon } from "../Icon";
import { Button } from "../Button";
import { useWrite } from "../useWrite";
import { useApp } from "../Strings";
import { OverviewMore, OverviewPanel, useOverviewBig } from "../overview/OverviewBox";
import { applyFramework } from "@/lib/db/strategyActions";
import { ALL_LEVELS, LEVELS, PERSPECTIVE_COUNT, isHidden, name, type FwPack, type LevelCounts, type LevelOrKpi } from "@/lib/domain/frameworks";
import { cn } from "../cn";

const CHIP: Partial<Record<LevelOrKpi, string>> = { pillar: "pillar", obj: "objective", kr: "key_result", ini: "initiative", kpi: "kpi" };

/** One level in the chain: white card, or a dashed "hidden" card. */
function LevelCard({ p, base, l, n, org, big }: { p: FwPack; base: FwPack; l: LevelOrKpi; n: number; org: string; big: boolean }) {
  const t = useT();
  if (isHidden(p, l)) return (
    <div data-level={l} data-hidden className="min-w-0 flex-1 rounded-box border-[1.5px] border-dashed border-white/45 px-2.5 py-2 text-on-navy-2">
      <div className="text-[11px] font-bold uppercase tracking-[.08em]">{t("fw.hidden")}</div><s className="text-[14px]">{name(p, l)}</s>
    </div>
  );
  const renamed = name(p, l) !== name(base, l);
  return (
    <div data-level={l} className="min-w-0 flex-1 rounded-box bg-white px-2.5 py-2 text-ink shadow-pop">
      <div className="text-[11px] font-bold uppercase tracking-[.08em]" style={{ color: CHIP[l] ? `var(--chip-${CHIP[l]}-tx)` : "var(--navy)" }}>{renamed ? name(base, l) : " "}</div>
      <b className={cn("block leading-tight", big ? "text-[15px]" : "text-[14px]")}>{name(p, l)}</b>
      <div className="text-[12px] text-mut" title={t("fw.inOrg", { n, org })}>{t("fw.items", { n })}</div>
    </div>
  );
}

/** The chain from the top of the plan to the work, the scorecard alongside, and for Balanced Scorecard the four perspective lanes. */
function Ladder({ p, base, counts, org, big }: { p: FwPack; base: FwPack; counts: LevelCounts; org: string; big: boolean }) {
  const t = useT();
  return (
    <div>
      <div className="flex items-stretch gap-2">
        {LEVELS.map((l, i) => (
          <Fragment key={l}>
            {i > 0 && <span className="self-center text-[18px] text-on-navy-2" aria-hidden>→</span>}
            <LevelCard p={p} base={base} l={l} n={l === "pillar" && p.grouping === "perspective" ? PERSPECTIVE_COUNT : counts[l]} org={org} big={big} />
          </Fragment>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <span className="text-[13px] text-on-navy-2">{t("fw.alongside")}</span>
        <span className="rounded-box border border-white/35 bg-white/10 px-3 py-1.5"><b>{name(p, "kpi")}</b> <span className="text-[12.5px] text-on-navy-2">· {t("fw.scorecardOf", { n: counts.kpi, cadence: t(`fwc.cad.${p.cadence}`).toLowerCase() })}</span></span>
      </div>
      {p.grouping === "perspective" && (
        <div className="mt-3.5 grid grid-cols-[130px_1fr] items-center gap-x-3 gap-y-1.5" data-testid="perspectives">
          {Array.from({ length: PERSPECTIVE_COUNT }, (_, i) => (
            <Fragment key={i}><span className="text-right text-[12.5px] text-on-navy-2">{i ? "↑ " : ""}{t(`fw.persp.${i + 1}`)}</span><span className="h-[22px] rounded-md bg-white/15" /></Fragment>
          ))}
          <span /><span className="text-[12.5px] text-on-navy-2">{t("fw.perspNote")}</span>
        </div>
      )}
    </div>
  );
}

const Kicker = ({ children }: { children: React.ReactNode }) => <div className="mb-1.5 text-[12px] font-bold uppercase tracking-[.08em] text-on-navy-2">{children}</div>;

/**
 * Settings › Frameworks overview (mockups FW01–FW06): how the previewed framework connects, what changes and what is added.
 * At double size (OverviewMore): where you will see it, the meeting rhythm with agendas, your data, and Apply.
 */
export function FrameworkOverview({ p, base, current, counts, org, canEdit }: { p: FwPack; base: FwPack; current: string; counts: LevelCounts; org: string; canEdit: boolean }) {
  const t = useT();
  const big = useOverviewBig();
  const { slug } = useApp();
  const { run } = useWrite();
  const renamed = ALL_LEVELS.filter((l) => !isHidden(p, l) && name(p, l) !== name(base, l)).slice(0, 5);
  const total = ALL_LEVELS.reduce((s, l) => s + counts[l], 0);
  const check = <Icon name="check" size={14} />;
  return (
    <div data-testid="framework-overview" data-framework={p.key}>
      <div className="grid grid-cols-[minmax(0,1fr)_300px] gap-7">
        <div className="min-w-0">
          <p className="m-0 mb-3.5 max-w-[760px] text-[14.5px] text-on-navy-2">{p.description}</p>
          <Ladder p={p} base={base} counts={counts} org={org} big={big} />
        </div>
        <div className="flex flex-col gap-3.5 border-l border-white/20 pl-5">
          <div><Kicker>{t("fw.changes")}</Kicker>
            <ul className="m-0 grid list-none gap-1 p-0 text-[13.5px]">
              {renamed.length ? renamed.map((l) => <li key={l} className="flex items-baseline gap-2"><span className="w-[92px] flex-none text-on-navy-2">{name(base, l)}</span><span>→ <b>{name(p, l)}</b></span><span className="ml-auto text-[12.5px] text-on-navy-2">{counts[l]}</span></li>)
                : <li className="text-on-navy-2">{t("fw.noRename")}</li>}
              {p.hide.map((l) => <li key={l} className="flex gap-2"><span style={{ color: "var(--ov-off)" }}>{t("fw.hidden")}</span><span>{t("fw.keptTags", { name: name(p, l as LevelOrKpi), n: counts[l as LevelOrKpi] })}</span></li>)}
            </ul>
          </div>
          <div><Kicker>{t("fw.added")}</Kicker>
            <ul className="m-0 grid list-none gap-1 p-0 text-[13.5px]">
              {p.rhythm.length ? p.rhythm.map((m) => <li key={m.name} className="flex items-baseline gap-2"><Icon name="calendar" size={14} /><span><b>{m.name}</b> <span className="text-on-navy-2">· {t(`fwc.cad.${m.cadence}`)} · {t("fwc.rhythm.min", { n: m.minutes })}</span></span></li>)
                : <li className="text-on-navy-2">{t("fw.noMeetings")}</li>}
              {p.extras.map((x) => <li key={x} className="flex items-baseline gap-2">{check}<span>{x}</span></li>)}
            </ul>
          </div>
        </div>
      </div>
      <OverviewMore>
        <OverviewPanel title={t("fw.where")}>
          <div className="grid grid-cols-2 gap-2">
            {([
              ["fw.where.plan", t("fw.where.planTx", { obj: name(p, "obj"), kr: name(p, "kr"), ini: name(p, "ini") })],
              ["fw.where.tree", t("fw.where.treeTx", { group: p.grouping === "perspective" ? t("fwc.perspectives", { n: PERSPECTIVE_COUNT }) : name(p, "pillar", true).toLowerCase() })],
              ["fw.where.checkins", t("fw.where.checkinsTx", { kr: name(p, "kr") })],
              ["fw.where.health", t("fw.where.healthTx", { cadence: t(`fwc.cad.${p.cadence}`), kpis: name(p, "kpi", true) })],
              ["fw.where.meetings", p.rhythm.length ? t("fw.where.meetingsTx", { n: p.rhythm.length }) : t("fw.where.none")],
              ["fw.where.foundation", p.foundation || t("fw.where.none")],
            ] as [string, string][]).map(([k, v]) => <div key={k} className="rounded-btn px-3 py-2.5" style={{ background: "var(--ov-tile)" }}><b className="text-[13.5px]">{t(k)}</b><div className="mt-0.5 text-[13px] text-on-navy-2">{v}</div></div>)}
          </div>
        </OverviewPanel>
        <OverviewPanel title={t("fw.rhythm")}>
          <div className="flex flex-col gap-2.5" data-testid="rhythm">
            {p.rhythm.length ? p.rhythm.map((m) => (
              <div key={m.name} className="grid grid-cols-[150px_minmax(0,1fr)] items-center gap-2.5">
                <span className="text-[13.5px]"><b>{m.name}</b><br /><span className="text-on-navy-2">{t(`fwc.cad.${m.cadence}`)} · {t("fwc.rhythm.min", { n: m.minutes })}</span></span>
                <div className="flex gap-[3px]">{m.agenda.map((a, i) => <span key={a.title} title={`${a.title} · ${a.minutes}`} className="truncate rounded px-1.5 py-1 text-[11.5px]" style={{ flex: a.minutes, background: `rgb(255 255 255 / ${0.12 + 0.06 * (i % 3)})` }}>{a.title}</span>)}</div>
              </div>
            )) : <span className="text-[13.5px] text-on-navy-2">{t("fw.rhythmNone")}</span>}
          </div>
        </OverviewPanel>
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5 rounded-box px-3.5 py-3 text-[13.5px]" style={{ background: "var(--ov-tile)" }}>
            <b>{t("fw.data")}</b>
            {[t("fw.data.kept", { n: total }), t("fw.data.names"), t("fw.data.back")].map((x) => <span key={x} className="flex items-start gap-1.5"><span style={{ color: "var(--ov-good)" }}>{check}</span>{x}</span>)}
            {p.grouping === "perspective" && <span style={{ color: "var(--ov-warn)" }}>{t("fw.data.map", { n: counts.obj })}</span>}
            {p.hide.length > 0 && <span style={{ color: "var(--ov-warn)" }}>{t("fw.data.hidden", { names: p.hide.map((l) => name(p, l as LevelOrKpi)).join(", ") })}</span>}
          </div>
          {p.key === current ? <span className="text-[13.5px] text-on-navy-2">{t("fw.activeNote")}</span>
            : canEdit && <Button variant="outline" className="self-start" onClick={() => run(() => applyFramework(slug, p.key))}>{t("fw.apply", { name: p.name })}</Button>}
        </div>
      </OverviewMore>
    </div>
  );
}
