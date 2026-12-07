"use client";
import { PageHeader } from "../PageHeader";
import { ContentBox } from "../ContentBox";
import { SectionTabs } from "../SectionTabs";
import { DataTable } from "../DataTable";
import { StatusPill } from "../StatusPill";
import { ProgressBar } from "../ProgressBar";
import { PersonAvatar } from "../PersonAvatar";
import { Button } from "../Button";
import { UnitPicker } from "../UnitPicker";
import { useT } from "../Strings";
import { useItemProps } from "../drawer/useItem";
import { OverviewControls } from "../overview/OverviewBox";
import { HomeOverview, useGo, useDashTab } from "./HomeOverview";
import { TaskGroups } from "./MyDashboard";
import { initiativeTone } from "@/lib/domain/progress";
import { UNIT_TABS } from "@/lib/domain/homeDash";
import { INITIATIVE_STATUSES } from "@/lib/domain/enums";
import type { UnitDashboardVM } from "@/lib/db/homeDash";
import { cn } from "../cn";

type VM = UnitDashboardVM;
const fmtDay = (d: string | null) => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }) : "");
const num = (v: number, u: string) => `${v.toLocaleString("en-GB")}${u === "%" ? " %" : u ? ` ${u}` : ""}`;
const BOX = { team: "ov-team", department: "ov-dept", organization: "ov-org" } as const;

/** Home › Team, Department and Organization (prototype vDash, dashBody and dashTabs). */
export function UnitDashboard({ vm, kicker, help, choices }: { vm: VM; kicker: string; help: string | null; choices: { value: string; label: string }[] }) {
  const t = useT();
  const go = useGo();
  const tabs = UNIT_TABS[vm.view];
  const [tab, setTab] = useDashTab(tabs);
  const o = vm.overview;
  const u = vm.unit;
  const lead = u?.leadId ? vm.people[u.leadId] : null;
  const S = (title: string, node: React.ReactNode, action?: React.ReactNode) => <Section title={title} action={action}>{node}</Section>;
  const panels: Record<string, React.ReactNode> = {
    tiles: <Tiles vm={vm} />,
    coming: S(t("ud.comingUp"), <ComingUp vm={vm} />, <Button onClick={() => go("meetings")}>{t("ud.meetings")}</Button>),
    krs: S(t("ud.krs"), <KeyResults vm={vm} />, <Button onClick={() => go("checkins")}>{t("ud.all")}</Button>),
    inis: S(t("ud.inis"), <Initiatives vm={vm} />),
    work: S(t("ud.sprintsWs"), <SprintsWork vm={vm} />),
    tasks: <TaskGroups g={vm.tasks} go={go} />,
    ck: S(t("ud.checkIns"), <KrTable vm={vm} />, <Button variant="primary" onClick={() => go("checkins")}>{t("ud.startCheckIn")}</Button>),
    ppl: S(t("ud.people", { n: vm.peopleRows.length }), <People vm={vm} />),
    units: S(t(vm.view === "organization" ? "ud.departments" : "ud.teams"), <Units vm={vm} />),
    kpi: S(t("ud.kpis"), <Kpis vm={vm} />, <Button onClick={() => go("kpis")}>{t("ud.all")}</Button>),
    pillars: S(t("hd.more.pillars"), <Pillars vm={vm} />),
    gov: S(t("hd.more.decisions"), <Governance vm={vm} />),
  };
  const LAYOUT: Record<string, string[]> = vm.view === "team"
    ? { ov: ["tiles", "coming"], krs: ["krs", "inis"], work: ["work", "tasks"], ck: ["ck"], ppl: ["ppl"] }
    : vm.view === "department"
      ? { ov: ["tiles", "coming"], krs: ["krs"], kpi: ["kpi"], teams: ["units", "ppl"], iw: ["inis", "work", "tasks"] }
      : { ov: ["tiles", "pillars"], krs: ["krs"], kpi: ["kpi"], dep: ["units"], del: ["inis", "work"], gov: ["coming", "gov"] };

  return (
    <div data-view={vm.view}>
      <PageHeader kicker={kicker} title={u?.name ?? ""} help={help} helpLabel={t("app.help")}
        actions={<span className="flex items-center gap-2">
          {vm.view !== "organization" && choices.length > 1 && <UnitPicker label={t(`ud.pick.${vm.view}`)} options={choices} value={u?.id ?? ""} />}
          {vm.view === "organization"
            ? <span className="rounded-full bg-[var(--st-on-bg)] px-3 py-1.5 text-[13px] font-semibold text-[var(--st-on-tx)]">{t("ud.orgChip", { n: u?.headcount ?? 0, d: u?.subs ?? 0 })}</span>
            : lead && <button type="button" onClick={() => go(`goals?p=${u!.leadId}`)} title={t("ud.openPerson", { name: lead.name })} className="flex items-center gap-1.5 rounded-full bg-[var(--st-on-bg)] py-1 pl-1 pr-3 text-[13px] font-semibold text-[var(--st-on-tx)] hover:opacity-90"><PersonAvatar initials={lead.initials} color={lead.color} size={20} />{t("ud.leadChip", { name: lead.name, n: u?.headcount ?? 0 })}</button>}
          {vm.view === "organization" && <Button onClick={() => go("map")}>{t("ud.strategyMap")}</Button>}
          <OverviewControls boxKey={BOX[vm.view]} summary={t("hd.summary", { n: o.attention, c: o.changes })} />
        </span>} />
      <HomeOverview boxKey={BOX[vm.view]} label={t(`ud.overview.${vm.view}`)} o={o} pillars={vm.pillars} decisions={vm.decisions} />
      <ContentBox boxKey={`dash-${vm.view}`} title={t("hd.dashboard")} actions={<SectionTabs label={t("hd.dashboard")} tabs={tabs.map((x) => ({ value: x, label: t(`ud.tab.${x}`) }))} value={tab} onChange={setTab} />}>
        <div role="tabpanel" aria-label={t(`ud.tab.${tab}`)} className="flex flex-col gap-5 p-3.5">
          {(LAYOUT[tab] ?? []).map((k) => <div key={k}>{panels[k]}</div>)}
        </div>
      </ContentBox>
    </div>
  );
}

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3 py-1"><h3 className="m-0 text-[20px] font-semibold text-ink">{title}</h3>{action}</div>
      {children}
    </section>
  );
}

/** Five tiles (prototype dashTiles). */
function Tiles({ vm }: { vm: VM }) {
  const t = useT();
  const go = useGo();
  const x = vm.tiles;
  const tile = (key: string, label: string, value: string, sub: React.ReactNode, bar: { p: number; c: string } | null, to: string) => (
    <button key={key} type="button" data-tile={key} onClick={() => go(to)} className="flex flex-col gap-1.5 rounded-box border border-bd bg-white p-4 text-left hover:border-navy">
      <span className="text-[12.5px] font-bold uppercase tracking-[.08em] text-t2">{label}</span>
      <b className="text-[26px] leading-tight text-navy">{value}</b>
      {bar && <span className="block h-1.5 w-full rounded-full bg-[var(--track)]"><i className="block h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, bar.p))}%`, background: bar.c }} /></span>}
      <span className="text-[13px] text-t2">{sub}</span>
    </button>
  );
  const warn = (n: number, text: string) => <b className={n ? "text-[var(--st-off-tx)]" : "text-[var(--st-on-tx)]"}>{text}</b>;
  return (
    <div className="grid grid-cols-5 gap-3" data-testid="unit-tiles">
      {tile("krs", t("ud.krs"), `${x.krs.avg}%`, <>{t("ud.tile.krTotal", { n: x.krs.total })} · {warn(x.krs.weak, t("ud.tile.weak", { n: x.krs.weak }))}</>, { p: x.krs.avg, c: "var(--navy)" }, "checkins")}
      {tile("inis", t("ud.inis"), String(x.inis.n), <>{warn(x.inis.delayed, t("ud.tile.delayed", { n: x.inis.delayed }))} · {t("ud.tile.completed", { n: x.inis.completed })}</>, { p: x.inis.avg, c: "var(--st-on-dot)" }, "plan")}
      {tile("work", t("ud.tile.work"), t("ud.tile.open", { n: x.work.open }), <>{x.work.overdue > 0 && <>{warn(x.work.overdue, t("ud.tile.overdue", { n: x.work.overdue }))} · </>}{t("ud.tile.doneWeek", { n: x.work.doneWeek })}</>, null, "mywork")}
      {tile("sprints", t("ud.tile.sprints"), String(x.sprints.n), t("ud.tile.points", { d: x.sprints.done, n: x.sprints.total }), { p: x.sprints.total ? (x.sprints.done / x.sprints.total) * 100 : 0, c: "var(--st-done-dot)" }, "sprints")}
      {tile("meet", t("ud.tile.meetings"), String(x.meetings.n), t("ud.tile.meetSub", { a: x.meetings.actions, v: x.meetings.votes }), null, "meetings")}
    </div>
  );
}

/** Key results, worst first (prototype krList). */
function KeyResults({ vm }: { vm: VM }) {
  const t = useT();
  const item = useItemProps();
  if (!vm.krs.length) return <p className="m-0 text-[13.5px] text-t2">{t("ud.noKrs")}</p>;
  return (
    <ul className="m-0 list-none p-0">
      {vm.krs.slice(0, vm.view === "organization" ? 10 : 8).map((k) => (
        <li key={k.id} {...item(`key_result:${k.id}`)} className="grid grid-cols-[minmax(0,1fr)_160px_44px_110px] items-center gap-3 rounded-btn border-b border-bd-2 px-1 py-2.5 text-[13.5px]">
          <span className="flex min-w-0 flex-col"><b className="truncate font-semibold">{k.name}</b><span className="truncate text-[12.5px] text-t2">{vm.people[k.ownerId ?? ""]?.name ?? "—"} · {num(k.current, k.unitLabel)} / {num(k.target, k.unitLabel)}</span></span>
          <ProgressBar value={k.progress} status={k.status} width={160} label={k.name} /><b className="text-right">{k.progress}%</b><StatusPill status={k.status} dot label={t(`status.${k.status}`)} />
        </li>
      ))}
    </ul>
  );
}

/** Initiatives by status, then the ones that need a look (prototype iniStack). */
function Initiatives({ vm }: { vm: VM }) {
  const t = useT();
  const item = useItemProps();
  if (!vm.inis.length) return <p className="m-0 text-[13.5px] text-t2">{t("ud.noInis")}</p>;
  const counts = INITIATIVE_STATUSES.map((s) => ({ s, n: vm.inis.filter((i) => i.status === s).length })).filter((x) => x.n);
  const look = vm.inis.filter((i) => i.status === "delayed" || i.status === "under_review" || (i.status !== "completed" && i.due && i.due < vm.today));
  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-3 overflow-hidden rounded-full" aria-hidden>{counts.map((c) => <i key={c.s} style={{ flex: c.n, background: `var(--st-${initiativeTone(c.s) === "on_track" ? "on" : initiativeTone(c.s) === "at_risk" ? "risk" : initiativeTone(c.s) === "off_track" ? "off" : initiativeTone(c.s) === "completed" ? "done" : "ns"}-dot)` }} />)}</div>
      <div className="flex flex-wrap gap-4 text-[12.5px] text-t2">{counts.map((c) => <span key={c.s}>{t(`iniStatus.${c.s}`)} · {c.n}</span>)}</div>
      <ul className="m-0 list-none p-0">
        {look.map((i) => <li key={i.id} {...item(`initiative:${i.id}`)} className="flex items-center justify-between gap-3 rounded-btn border-b border-bd-2 px-1 py-2 text-[13.5px]"><b className="font-semibold">{i.name}</b><span className="text-[12.5px] text-t2">{t(`iniStatus.${i.status}`)} · {i.progress}% · {t("ud.due", { d: fmtDay(i.due) })}</span></li>)}
      </ul>
    </div>
  );
}

/** Active sprints and workspaces (prototype spMini and the workspace cards). */
function SprintsWork({ vm }: { vm: VM }) {
  const t = useT();
  const go = useGo();
  if (!vm.sprints.length && !vm.workspaces.length) return <p className="m-0 text-[13.5px] text-t2">{t("ud.noSprints")}</p>;
  const card = (key: string, name: string, p: number, sub: string, to: string, pill?: React.ReactNode) => (
    <button key={key} type="button" onClick={() => go(to)} className="flex flex-col gap-1.5 rounded-box border border-bd bg-white p-3 text-left hover:border-navy">
      <span className="flex items-center gap-2"><b className="flex-1 text-[14px]">{name}</b>{pill}</span>
      <span className="block h-1.5 w-full rounded-full bg-[var(--track)]"><i className="block h-full rounded-full bg-navy" style={{ width: `${p}%` }} /></span>
      <span className="text-[12.5px] text-t2">{sub}</span>
    </button>
  );
  return (
    <div className="grid grid-cols-2 gap-3">
      {vm.sprints.map((s) => card(s.id, s.name, s.total ? (s.done / s.total) * 100 : 0, t("ud.tile.points", { d: s.done, n: s.total }), `work/sprints?sprint=${s.id}`))}
      {vm.workspaces.map((w) => card(w.id, w.name, w.n ? (w.done / w.n) * 100 : 0, t(w.overdue ? "ud.wsItemsOver" : "ud.wsItems", { d: w.done, n: w.n, o: w.overdue }), `work/workspaces/${w.id}`, <StatusPill status={w.status} label={t(`status.${w.status}`)} />))}
    </div>
  );
}

/** Governance meetings in the next 14 days, open actions, decisions to vote (prototype meetSec). */
function ComingUp({ vm }: { vm: VM }) {
  const t = useT();
  const go = useGo();
  const row = "flex items-center justify-between gap-3 rounded-btn bg-soft px-3 py-2 text-[13.5px]";
  return (
    <div className="flex flex-col gap-2">
      {vm.meetings.map((m) => <button key={m.id} type="button" onClick={() => go(`meetings/${m.id}`)} className={cn(row, "text-left hover:bg-sel")}><b className="font-semibold">{m.name}</b><span className="text-[12.5px] text-t2">{fmtDay(m.date)}</span></button>)}
      {!vm.meetings.length && <p className="m-0 text-[13.5px] text-t2">{t("ud.noMeetings")}</p>}
      {vm.actions.length > 0 && <h4 className="m-0 mt-2 text-[12.5px] font-extrabold uppercase tracking-[.08em] text-t2">{t("hd.more.actions")}</h4>}
      {vm.actions.slice(0, 5).map((a) => { const p = a.ownerId ? vm.people[a.ownerId] : null; return (
        <div key={a.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 border-b border-bd-2 py-2 text-[13.5px]">
          <span className="flex flex-col"><b className="font-semibold">{a.title}</b><span className="text-[12.5px] text-t2">{a.meeting}</span></span>
          {p ? <PersonAvatar initials={p.initials} color={p.color} size={22} /> : <span />}
          <span className={cn("text-[12.5px]", a.due && a.due < vm.today ? "font-bold text-[var(--st-off-tx)]" : "text-t2")}>{a.due && a.due < vm.today ? t("hd.overdueOn", { d: fmtDay(a.due) }) : fmtDay(a.due)}</span>
        </div>); })}
      {vm.decisions.length > 0 && <h4 className="m-0 mt-2 text-[12.5px] font-extrabold uppercase tracking-[.08em] text-t2">{t("ud.toVote")}</h4>}
      {vm.decisions.map((x) => <button key={x.id} type="button" onClick={() => go("decide")} className={cn(row, "text-left hover:bg-sel")}><b className="font-semibold">{x.title}</b><span className="text-[12.5px] text-t2">{t("ud.tally", { f: x.for, a: x.against })}</span></button>)}
    </div>
  );
}

/** Decisions waiting with a Vote button (prototype dtGov). */
function Governance({ vm }: { vm: VM }) {
  const t = useT();
  const go = useGo();
  if (!vm.decisions.length) return <p className="m-0 text-[13.5px] text-t2">{t("hd.empty.decisions")}</p>;
  return <ul className="m-0 list-none p-0">{vm.decisions.map((x) => <li key={x.id} className="flex items-center justify-between gap-3 border-b border-bd-2 py-2 text-[13.5px]"><b className="font-semibold">{x.title}</b><Button onClick={() => go("decide")}>{t("hd.vote")}</Button></li>)}</ul>;
}

/** Key results with this week's check-in (prototype dtKrTable). */
function KrTable({ vm }: { vm: VM }) {
  const t = useT();
  return (
    <div className="flex flex-col gap-2">
      <p className="m-0 text-[13.5px] text-t2">{t("ud.ckSummary", { n: vm.krs.filter((k) => k.checkedIn).length, of: vm.krs.length })}</p>
      <DataTable label={t("ud.checkIns")} rows={vm.krs} rowKey={(k) => k.id} itemKey={(k) => `key_result:${k.id}`} columns={[
        { key: "n", header: t("plan.type.key_result"), sort: (k) => k.name, cell: (k) => <b className="font-semibold">{k.name}</b> },
        { key: "v", header: t("ud.nowTarget"), cell: (k) => `${num(k.current, k.unitLabel)} / ${num(k.target, k.unitLabel)}` },
        { key: "p", header: t("plan.col.progress"), sort: (k) => k.progress, cell: (k) => <span className="flex items-center gap-2"><ProgressBar value={k.progress} status={k.status} width={100} label={k.name} /><b>{k.progress}%</b></span> },
        { key: "s", header: t("plan.col.status"), sort: (k) => k.status, cell: (k) => <StatusPill status={k.status} dot label={t(`status.${k.status}`)} /> },
        { key: "c", header: t("hd.col.checkIn"), cell: (k) => <span className={cn("font-semibold", k.checkedIn ? "text-[var(--st-on-tx)]" : "text-[var(--st-risk-tx)]")}>{t(k.checkedIn ? "hd.thisWeek" : "hd.missing")}</span> },
        { key: "o", header: t("plan.col.owner"), cell: (k) => vm.people[k.ownerId ?? ""]?.name ?? "—" },
      ]} />
    </div>
  );
}

/** People in the unit; a click opens the person's goals (prototype peopleTable, osel). */
function People({ vm }: { vm: VM }) {
  const t = useT();
  const go = useGo();
  return (
    <DataTable label={t("ud.people", { n: vm.peopleRows.length })} rows={vm.peopleRows} rowKey={(p) => p.id} onRowClick={(p) => go(`goals?p=${p.id}`)} columns={[
      { key: "n", header: t("ud.col.person"), sort: (p) => vm.people[p.id]?.name ?? "", cell: (p) => { const x = vm.people[p.id]; return x ? <span className="flex items-center gap-2.5"><PersonAvatar initials={x.initials} color={x.color} size={26} /><span className="flex flex-col"><b className="font-semibold">{x.name}</b><span className="text-[13px] text-t2">{x.title}</span></span></span> : "—"; } },
      { key: "o", header: t("ud.col.open"), align: "right", sort: (p) => p.open, cell: (p) => p.open },
      { key: "pt", header: t("ud.col.points"), align: "right", sort: (p) => p.points, cell: (p) => p.points },
      { key: "od", header: t("ud.col.overdue"), align: "right", sort: (p) => p.overdue, cell: (p) => <span className={p.overdue ? "text-[var(--st-off-tx)]" : undefined}>{p.overdue}</span> },
      { key: "k", header: t("ud.krs"), align: "right", sort: (p) => p.krAvg ?? -1, cell: (p) => (p.krAvg === null ? "—" : `${p.krAvg}%`) },
    ]} />
  );
}

/** Sub-units with their health; a click opens that unit's dashboard (prototype unitTable, dunit). */
function Units({ vm }: { vm: VM }) {
  const t = useT();
  const go = useGo();
  if (!vm.units.length) return <p className="m-0 text-[13.5px] text-t2">{t("ud.noUnits")}</p>;
  return (
    <DataTable label={t("ud.teams")} rows={vm.units} rowKey={(u) => u.id} onRowClick={(u) => go(`home?tab=${u.type === "department" ? "department" : "team"}&unit=${u.id}`)} columns={[
      { key: "n", header: t("ud.col.unit"), sort: (u) => u.name, cell: (u) => <span className="flex flex-col"><b className="font-semibold">{u.name}</b><span className="text-[13px] text-t2">{t(`unitType.${u.type}`)}</span></span> },
      { key: "l", header: t("ud.col.lead"), cell: (u) => { const p = u.leadId ? vm.people[u.leadId] : null; return p ? <span className="flex items-center gap-2 whitespace-nowrap"><PersonAvatar initials={p.initials} color={p.color} size={22} />{p.name}</span> : "—"; } },
      { key: "h", header: t("ud.col.people"), align: "right", sort: (u) => u.headcount, cell: (u) => u.headcount.toLocaleString("en-GB") },
      { key: "k", header: t("ud.krs"), sort: (u) => u.krAvg ?? -1, cell: (u) => <span className="flex items-center gap-2"><ProgressBar value={u.krAvg ?? 0} status={u.health} width={90} label={u.name} /><b className="text-[13px]">{u.krAvg === null ? "—" : `${u.krAvg}%`}</b></span> },
      { key: "w", header: t("ud.col.weak"), align: "right", sort: (u) => u.weak, cell: (u) => u.weak },
      { key: "o", header: t("ud.col.openWork"), align: "right", sort: (u) => u.open, cell: (u) => u.open },
      { key: "d", header: t("ud.col.overdue"), align: "right", sort: (u) => u.overdue, cell: (u) => u.overdue },
      { key: "s", header: t("ud.col.health"), sort: (u) => u.health, cell: (u) => <StatusPill status={u.health} dot label={t(`status.${u.health}`)} /> },
    ]} />
  );
}

/** KPI cards (prototype dkpis). */
function Kpis({ vm }: { vm: VM }) {
  const t = useT();
  const item = useItemProps();
  if (!vm.kpis.length) return <p className="m-0 text-[13.5px] text-t2">{t("ud.noKpis")}</p>;
  return (
    <ul className="m-0 grid list-none grid-cols-4 gap-3 p-0">
      {vm.kpis.slice(0, vm.view === "organization" ? 8 : 4).map((k) => (
        <li key={k.id} {...item(`kpi:${k.id}`)} className="flex flex-col gap-1 rounded-box border border-bd bg-white p-3.5">
          <span className="text-[13px] text-t2">{k.name}</span><b className="text-[20px] text-navy">{num(k.value, k.unitLabel)}</b>
          <span className="text-[12.5px] text-t2">{t("ud.target", { v: num(k.target, k.unitLabel) })}</span>
          <StatusPill status={k.status} dot label={t(`status.${k.status}`)} className="self-start" />
        </li>
      ))}
    </ul>
  );
}

/** Pillars progress (prototype dashBody 'org'). */
function Pillars({ vm }: { vm: VM }) {
  const t = useT();
  const item = useItemProps();
  return (
    <ul className="m-0 list-none p-0">
      {vm.pillars.map((p) => (
        <li key={p.id} {...item(`pillar:${p.id}`)} className="grid grid-cols-[minmax(0,1fr)_120px_44px_110px] items-center gap-3 rounded-btn border-b border-bd-2 px-1 py-3 text-[13.5px]">
          <span className="flex flex-col"><b className="text-[15px] font-semibold">{p.name}</b><span className="text-[12.5px] text-t2">{t("ud.pillarSub", { n: p.objectives, who: vm.people[p.ownerId ?? ""]?.name ?? "—" })}</span></span>
          <ProgressBar value={p.progress} status={p.status} width={120} label={p.name} /><b className="text-right">{p.progress}%</b><StatusPill status={p.status} dot label={t(`status.${p.status}`)} />
        </li>
      ))}
    </ul>
  );
}
