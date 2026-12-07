"use client";
import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PageHeader } from "../PageHeader";
import { ContentBox } from "../ContentBox";
import { SectionTabs } from "../SectionTabs";
import { DataTable } from "../DataTable";
import { StatusPill } from "../StatusPill";
import { ProgressBar } from "../ProgressBar";
import { PersonAvatar } from "../PersonAvatar";
import { Button } from "../Button";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { useItem, useItemProps } from "../drawer/useItem";
import { OverviewBox, OverviewControls, OverviewPanel } from "../overview/OverviewBox";
import { BarList, MiniList } from "../overview/Charts";
import { saveTask } from "@/lib/db/peopleActions";
import { greetingKey, type OvRow } from "@/lib/domain/homeDash";
import { initiativeTone } from "@/lib/domain/progress";
import type { MyDashboardVM } from "@/lib/db/homeDash";
import { cn } from "../cn";

const TABS = ["week", "krs", "work", "meet", "co"] as const;
const DOT: Record<OvRow["tone"], string> = { off: "var(--ov-off)", risk: "var(--ov-effort)", change: "var(--ov-change)", ok: "var(--ov-ini-completed)", info: "var(--ov-risk)" };
const STAT: Record<string, string> = { off: "var(--ov-off)", risk: "var(--ov-off)", ok: "var(--ov-good)" };
const COL_TONE: Record<string, OvRow["tone"]> = { atRisk: "off", effort: "risk", change: "change", forward: "ok" };

/** Home › My dashboard (prototype homeHead + orgOv scoped to me + dashTabs 'home' with vLWeek as This week). */
export function MyDashboard({ vm, help, firstName }: { vm: MyDashboardVM; help: string | null; firstName: string }) {
  const t = useT();
  const { slug } = useApp();
  const router = useRouter(); const path = usePathname(); const params = useSearchParams();
  const { open } = useItem();
  const [hour, setHour] = useState<number | null>(null);
  useEffect(() => setHour(new Date().getHours()), []);
  const o = vm.overview;
  const go = (where: string) => router.push(`/${slug}/${({ mywork: "my-work", plan: "strategy/plan", checkins: "strategy/check-ins", kpis: "strategy/health", decide: "meetings/actions?status=proposed", actions: "meetings/actions", foundation: "strategy/foundation", meetings: "meetings" } as Record<string, string>)[where] ?? where}`);
  const act = (r: OvRow) => (r.open ? open(r.open) : r.go ? go(r.go) : undefined);
  const rowText = (r: OvRow) => (r.titleKey ? t(r.titleKey, { name: r.title }) : r.title);
  const meta = (m: { key: string; vars: Record<string, string | number> }) => t(m.key, m.vars);

  const col = (key: "atRisk" | "effort" | "change" | "forward") => {
    const rows = o[key];
    return (
      <div key={key} data-answer={key} className="min-w-0">
        <h3 className="m-0 mb-3 flex items-baseline justify-between text-[12px] font-extrabold uppercase tracking-[.1em] text-on-navy">{t(`hd.col.${key}`)}{rows.length > 4 && <span className="font-normal normal-case tracking-normal text-on-navy-2">{t("five.more", { n: rows.length - 4 })}</span>}</h3>
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {rows.slice(0, 4).map((r, i) => (
            <li key={`${r.title}-${i}`}>
              <button type="button" onClick={() => act(r)} className="grid w-full grid-cols-[10px_1fr] gap-2.5 rounded-btn text-left outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white">
                <i aria-hidden className="mt-1.5 h-2.5 w-2.5 rounded-full" style={{ background: DOT[COL_TONE[key]!] }} />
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
      <div className="mb-5 grid grid-cols-6 border-b border-white/20 pb-4">
        {o.stats.map((s) => (
          <button key={s.labelKey} type="button" onClick={() => go(s.go)} className="border-white/25 px-4 text-left outline-none first:pl-1 hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-white [&:not(:last-child)]:border-r">
            <div className="text-[26px] font-bold leading-tight" style={{ color: s.tone ? STAT[s.tone] : undefined }}>{s.value}</div>
            <div className="text-[13.5px] text-on-navy-2">{t(s.labelKey)}</div>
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
    <OverviewPanel key="pil" title={t("hd.more.pillars")}><BarList rows={vm.pillars.map((p) => ({ id: p.id, name: p.name, value: p.progress, color: `var(--ov-${p.status === "off_track" ? "off" : p.status === "at_risk" ? "risk" : "on"})` }))} onPick={(id) => open(`pillar:${id}`)} pickLabel={(n, v) => `${n} ${v} %`} /></OverviewPanel>,
    <OverviewPanel key="kpi" title={t("hd.more.kpis")}>{list(o.kpisOff, "hd.empty.kpis")}</OverviewPanel>,
    <OverviewPanel key="dec" title={t("hd.more.decisions")}>{list(vm.decisions.map((x) => ({ title: x.title, meta: { key: "hd.waitingVote", vars: {} }, go: "decide", tone: "change" as const })), "hd.empty.decisions")}</OverviewPanel>,
    <OverviewPanel key="act" title={t("hd.more.actions")}>{list(o.openActions, "hd.empty.actions")}</OverviewPanel>,
  ];

  const tab = (TABS as readonly string[]).includes(params.get("dtab") ?? "") ? params.get("dtab")! : "week";
  const setTab = (v: string) => { const q = new URLSearchParams(params); q.set("dtab", v); router.replace(`${path}?${q}`, { scroll: false }); };

  return (
    <div data-view="my">
      <PageHeader kicker={t("home.kicker")} title={hour === null ? " " : t(greetingKey(hour), { name: firstName })} help={help} helpLabel={t("app.help")}
        actions={<span className="flex items-center gap-2">
          <Button onClick={() => go("foundation")}>{t("hd.foundation")}</Button>
          <Button variant="primary" onClick={() => go("checkins")}>{t("hd.checkIn")}</Button>
          <OverviewControls boxKey="ov-home" summary={t("hd.summary", { n: o.attention, c: o.changes })} />
        </span>} />
      <OverviewBox boxKey="ov-home" label={t("hd.overview")} panels={[five]} more={more} />
      <ContentBox boxKey="dash-home" title={t("hd.dashboard")} actions={<SectionTabs label={t("hd.dashboard")} tabs={TABS.map((x) => ({ value: x, label: t(`hd.tab.${x}`) }))} value={tab} onChange={setTab} />}>
        <div role="tabpanel" aria-label={t(`hd.tab.${tab}`)} className="p-3.5">
          {tab === "week" && <ThisWeek vm={vm} go={go} />}
          {tab === "krs" && <MyKeyResults vm={vm} />}
          {tab === "work" && <MyWork vm={vm} go={go} />}
          {tab === "meet" && <Meetings vm={vm} go={go} />}
          {tab === "co" && <Company vm={vm} go={go} />}
        </div>
      </ContentBox>
    </div>
  );
}

const Card = ({ title, aside, children, className, navy = false }: { title: string; aside?: React.ReactNode; children: React.ReactNode; className?: string; navy?: boolean }) => (
  <section className={cn("flex flex-col gap-2 rounded-box border p-[18px]", navy ? "border-navy bg-navy text-white" : "border-bd bg-white", className)}>
    <div className="flex items-baseline gap-3"><h3 className={cn("m-0 text-[12.5px] font-extrabold uppercase tracking-[.1em]", navy ? "text-on-navy" : "text-navy")}>{title}</h3>{aside}</div>
    {children}
  </section>
);
const fmtDay = (d: string | null) => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "");
const fmtFull = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** This week (prototype vLWeek): needs you, objectives progress, what moved, next ritual, my tasks, written back. */
function ThisWeek({ vm, go }: { vm: MyDashboardVM; go: (w: string) => void }) {
  const t = useT();
  const { slug } = useApp();
  const router = useRouter();
  const { open } = useItem();
  const item = useItemProps();
  const { run } = useWrite();
  const toggle = async (id: string, done: boolean) => { const r = await run(saveTask(slug, id, { status: done ? "done" : "to_do" })); if (r.ok) router.refresh(); };
  const btn = (n: MyDashboardVM["needs"][number]) => n.action === "decide" ? <Button onClick={() => go("decide")}>{t("hd.decide.btn")}</Button>
    : n.action === "checkin" ? <Button onClick={() => go("checkins")}>{t("hd.checkIn")}</Button> : <Button onClick={() => open(n.target)}>{t("hd.unblock")}</Button>;
  return (
    <div className="grid items-start gap-3.5" style={{ gridTemplateColumns: "minmax(0,1.1fr) minmax(0,1fr) 320px" }}>
      <Card title={t("hd.needsYou", { n: vm.needs.length })}>
        <ul className="m-0 list-none p-0" data-testid="needs-you">
          {vm.needs.map((n) => (
            <li key={n.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 border-b border-bd-2 py-3">
              <StatusPill status={n.tone} dot label={t(`status.${n.tone}`)} />
              <span className="flex min-w-0 flex-col"><b className="text-[14px] font-semibold">{n.title}</b><span className="text-[13px] text-t2">{t(n.meta.key, n.meta.vars)}</span></span>
              {btn(n)}
            </li>
          ))}
          {!vm.needs.length && <li className="text-[13.5px] text-t2">{t("hd.nothingWaiting")}</li>}
        </ul>
        <h3 className="m-0 mt-4 text-[12.5px] font-extrabold uppercase tracking-[.1em] text-navy">{t("hd.objProgress")}</h3>
        <ul className="m-0 list-none p-0">
          {vm.objectives.map((o) => (
            <li key={o.id} {...item(`objective:${o.id}`)} className="grid grid-cols-[minmax(0,1fr)_120px_40px] items-center gap-2 rounded-btn py-2 text-[13px]">
              <span className="truncate">{o.name}</span><ProgressBar value={o.progress} status={o.status} width={120} label={o.name} /><b className="text-right">{o.progress}%</b>
            </li>
          ))}
        </ul>
      </Card>
      <Card title={t("hd.moved")} className="self-stretch">
        <ul className="m-0 list-none p-0" data-testid="moved">
          {vm.moved.map((m) => {
            const p = m.actorId ? vm.people[m.actorId] : null;
            return (
              <li key={m.id} {...item(m.key)} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2.5 border-b border-bd-2 px-1 py-3.5 text-[13.5px]">
                {p ? <PersonAvatar initials={p.initials} color={p.color} size={24} /> : <span />}
                <span className="flex flex-col"><b className="font-semibold">{t(m.text.key, { ...m.text.vars, to: m.text.statusKey ? t(m.text.statusKey) : String(m.text.vars.to ?? "") })}</b><span className="text-[12.5px] text-t2">{p?.name ?? ""} · {fmtDay(m.at)}</span></span>
              </li>
            );
          })}
          {!vm.moved.length && <li className="text-[13.5px] text-t2">{t("hd.nothingMoved")}</li>}
        </ul>
      </Card>
      <div className="flex flex-col gap-3">
        {vm.next && (
          <Card navy title={t("hd.nextRitual")}>
            <b className="text-[17px]">{vm.next.name}</b>
            <span className="text-[13px] text-on-navy-2">{t("hd.nextMeta", { date: fmtFull(vm.next.date), time: vm.next.time, n: vm.next.agenda })}</span>
            <span className="mt-1 flex gap-2">
              <Button className="border-white bg-white text-navy" onClick={() => go(`meetings/${vm.next!.id}`)}>{t("hd.prepare")}</Button>
              <Button className="border-white bg-white text-navy" onClick={() => go(`meetings/${vm.next!.id}?live=1`)}>{t("hd.startLive")}</Button>
            </span>
          </Card>
        )}
        <Card title={t("hd.myTasks")} aside={<span className="text-[12.5px] text-t2">{t("hd.doneOf", { n: vm.week.filter((x) => x.done).length, of: vm.week.length })}</span>}>
          <ul className="m-0 list-none p-0">
            {vm.week.map((x) => (
              <li key={x.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-bd-2 py-2 text-[13.5px]">
                <input type="checkbox" checked={x.done} onChange={(e) => toggle(x.id, e.target.checked)} aria-label={x.name} className="h-4 w-4 accent-[var(--navy)]" />
                <button type="button" onClick={() => open(`task:${x.id}`)} className="flex min-w-0 flex-col text-left"><b className={cn("truncate font-semibold", x.done && "text-mut line-through")}>{x.name}</b>{x.initiative && <span className="truncate text-[12.5px] text-t2">{x.initiative}</span>}</button>
                <em className={cn("text-[12px] not-italic text-t2", !x.done && x.due && x.due < vm.today && "font-bold text-[var(--st-off-tx)]")}>{fmtDay(x.due)}</em>
              </li>
            ))}
            {!vm.week.length && <li className="text-[13.5px] text-t2">{t("hd.noTasks")}</li>}
          </ul>
        </Card>
        <Card title={t("hd.writtenBack", { n: vm.writtenBack.length })}>
          {vm.writtenBack.length ? vm.writtenBack.map((x) => <span key={x.id} className="text-[13px]">✓ {x.title}</span>) : <span className="text-[13px] text-t2">{t("hd.writtenBackEmpty")}</span>}
        </Card>
      </div>
    </div>
  );
}

/** My key results and the initiatives that move them (prototype dtKrTable + dtIniTable). */
function MyKeyResults({ vm }: { vm: MyDashboardVM }) {
  const t = useT();
  const who = (id: string | null) => (id ? vm.people[id]?.name ?? "—" : "—");
  return (
    <div className="flex flex-col gap-4">
      <DataTable label={t("hd.tab.krs")} rows={vm.krs} rowKey={(k) => k.id} itemKey={(k) => `key_result:${k.id}`} columns={[
        { key: "n", header: t("plan.type.key_result"), sort: (k) => k.name, cell: (k) => <span className="flex flex-col"><b className="font-semibold">{k.name}</b><span className="text-[13px] text-mut">{k.objective}</span></span> },
        { key: "p", header: t("plan.col.progress"), sort: (k) => k.progress, cell: (k) => <span className="flex items-center gap-2"><ProgressBar value={k.progress} status={k.status} width={110} label={k.name} /><b className="text-navy">{k.progress} %</b></span> },
        { key: "s", header: t("plan.col.status"), sort: (k) => k.status, cell: (k) => <StatusPill status={k.status} dot label={t(`status.${k.status}`)} /> },
        { key: "c", header: t("hd.col.checkIn"), cell: (k) => <span className={cn("font-semibold", k.checkedIn ? "text-[var(--st-on-tx)]" : "text-[var(--st-risk-tx)]")}>{t(k.checkedIn ? "hd.thisWeek" : "hd.missing")}</span> },
        { key: "o", header: t("plan.col.owner"), sort: (k) => who(k.ownerId), cell: (k) => who(k.ownerId) },
      ]} />
      {vm.inis.length > 0 && (
        <DataTable label={t("plan.type.initiative")} rows={vm.inis} rowKey={(i) => i.id} itemKey={(i) => `initiative:${i.id}`} columns={[
          { key: "n", header: t("plan.type.initiative"), sort: (i) => i.name, cell: (i) => <b className="font-semibold">{i.name}</b> },
          { key: "s", header: t("plan.col.status"), sort: (i) => i.status, cell: (i) => <StatusPill status={initiativeTone(i.status)} label={t(`iniStatus.${i.status}`)} /> },
          { key: "p", header: t("plan.col.progress"), sort: (i) => i.progress, cell: (i) => <span className="flex items-center gap-2"><ProgressBar value={i.progress} status={initiativeTone(i.status)} width={110} label={i.name} /><b className="text-navy">{i.progress} %</b></span> },
          { key: "d", header: t("plan.f.due"), sort: (i) => i.due ?? "", cell: (i) => fmtDay(i.due) || "—" },
          { key: "o", header: t("plan.col.owner"), sort: (i) => who(i.ownerId), cell: (i) => who(i.ownerId) },
        ]} />
      )}
    </div>
  );
}

/** My tasks: overdue, this week, later, done (prototype dtTasks). */
function MyWork({ vm, go }: { vm: MyDashboardVM; go: (w: string) => void }) {
  const t = useT();
  const item = useItemProps();
  const g = vm.groups;
  const groups = [["overdue", g.overdue, "var(--st-off-tx)"], ["week", g.week, "var(--navy)"], ["later", g.later, "var(--t2)"], ["done", g.done, "var(--st-on-tx)"]] as const;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-4 gap-3.5" data-testid="work-groups">
        {groups.map(([k, rows, c]) => (
          <div key={k} data-group={k}>
            <div className="mb-1 text-[12.5px] font-extrabold uppercase tracking-[.08em]" style={{ color: c }}>{t(`hd.grp.${k}`)} · {rows.length}</div>
            <ul className="m-0 list-none p-0">
              {rows.slice(0, 8).map((x) => (
                <li key={x.id} {...item(`task:${x.id}`)} className="flex items-center justify-between gap-2 border-b border-bd-2 py-2 text-[13.5px]">
                  <span className={cn("min-w-0 truncate", x.done && "text-mut line-through")}>{x.name}</span><small className="whitespace-nowrap font-semibold" style={{ color: c }}>{x.due ? fmtDay(x.due) : t("hd.noDate")}</small>
                </li>
              ))}
              {!rows.length && <li className="text-[13px] text-t2">{t("hd.nothingHere")}</li>}
            </ul>
          </div>
        ))}
      </div>
      <div><Button onClick={() => go("mywork")}>{t("hd.openMyWork")}</Button></div>
    </div>
  );
}

/** Meetings: coming up, decisions waiting, open actions (prototype 'meet' tab + dtGov). */
function Meetings({ vm, go }: { vm: MyDashboardVM; go: (w: string) => void }) {
  const t = useT();
  return (
    <div className="grid grid-cols-3 gap-3.5">
      <Card title={t("hd.comingUp")}>
        <ul className="m-0 list-none p-0">
          {vm.comingUp.map((m) => <li key={m.id} className="flex items-center justify-between gap-2 border-b border-bd-2 py-2 text-[13.5px]"><button type="button" className="text-left font-semibold hover:text-navy" onClick={() => go(`meetings/${m.id}`)}>{m.name}</button><small className="whitespace-nowrap text-t2">{fmtDay(m.date)} · {m.time}</small></li>)}
          {!vm.comingUp.length && <li className="text-[13px] text-t2">{t("hd.nothingHere")}</li>}
        </ul>
        <div><Button onClick={() => go("meetings")}>{t("hd.openMeetings")}</Button></div>
      </Card>
      <Card title={t("hd.more.decisions")}>
        <ul className="m-0 list-none p-0">
          {vm.decisions.map((x) => <li key={x.id} className="flex items-center justify-between gap-2 border-b border-bd-2 py-2 text-[13.5px]"><b className="font-semibold">{x.title}</b><Button onClick={() => go("decide")}>{t("hd.vote")}</Button></li>)}
          {!vm.decisions.length && <li className="text-[13px] text-t2">{t("hd.empty.decisions")}</li>}
        </ul>
      </Card>
      <Card title={t("hd.more.actions")}>
        <ul className="m-0 list-none p-0">
          {vm.actions.map((a) => <li key={a.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 border-b border-bd-2 py-2 text-[13.5px]"><span>{a.title}</span><small className="text-t2">{a.owner}</small><small className={cn("whitespace-nowrap font-semibold", a.due && a.due < vm.today ? "text-[var(--st-off-tx)]" : "text-t2")}>{fmtDay(a.due)}</small></li>)}
          {!vm.actions.length && <li className="text-[13px] text-t2">{t("hd.empty.actions")}</li>}
        </ul>
      </Card>
    </div>
  );
}

/** Company: how the whole organisation is doing, by pillar, with the open decisions (prototype vOverview, condensed). */
function Company({ vm, go }: { vm: MyDashboardVM; go: (w: string) => void }) {
  const t = useT();
  const item = useItemProps();
  return (
    <div className="grid grid-cols-2 gap-3.5">
      <Card title={t("hd.more.pillars")}>
        <ul className="m-0 list-none p-0">
          {vm.pillars.map((p) => (
            <li key={p.id} {...item(`pillar:${p.id}`)} className="grid grid-cols-[minmax(0,1fr)_160px_44px] items-center gap-2 rounded-btn py-2 text-[13.5px]"><span className="truncate font-semibold">{p.name}</span><ProgressBar value={p.progress} status={p.status} width={160} label={p.name} /><b className="text-right">{p.progress}%</b></li>
          ))}
        </ul>
        <div><Button onClick={() => go("plan")}>{t("hd.openPlan")}</Button></div>
      </Card>
      <Card title={t("hd.objProgress")}>
        <ul className="m-0 list-none p-0">
          {vm.objectives.map((o) => (
            <li key={o.id} {...item(`objective:${o.id}`)} className="grid grid-cols-[minmax(0,1fr)_120px_40px] items-center gap-2 rounded-btn py-2 text-[13px]"><span className="truncate">{o.name}</span><ProgressBar value={o.progress} status={o.status} width={120} label={o.name} /><b className="text-right">{o.progress}%</b></li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
