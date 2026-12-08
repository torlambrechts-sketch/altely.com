"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "../Icon";
import { PersonAvatar } from "../PersonAvatar";
import { ProgressBar } from "../ProgressBar";
import { Button } from "../Button";
import { Field, Select } from "../Field";
import { PlanItemModal } from "../plan/PlanItemModal";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { cn } from "../cn";
import { useItem, lastOpen } from "./useItem";
import { StatusPill } from "../StatusPill";
import { PlanActualBars, Sparkline } from "../charts/SpendCharts";
import { eur } from "@/lib/domain/brief";
import { loadItem } from "@/lib/db/itemActions";
import { saveTask } from "@/lib/db/peopleActions";
import { TASK_STATUSES, type Status, type TaskStatus } from "@/lib/domain/enums";
import type { ItemDetailVM, DrawerRow } from "@/lib/db/itemDetail";

const tk = (s: Status) => ({ on_track: "on", at_risk: "risk", off_track: "off", completed: "done", not_started: "ns" } as const)[s];
const ring = "outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-navy";

/** Card inside the drawer body. */
function Card({ title, action, children, testId }: { title: string; action?: React.ReactNode; children: React.ReactNode; testId?: string }) {
  return (
    <section data-testid={testId} className="rounded-box border border-bd bg-white px-4 py-3.5">
      <div className="mb-2 flex min-h-9 items-center justify-between gap-2"><h3 className="m-0 text-[12.5px] font-bold uppercase tracking-[.1em] text-mut">{title}</h3>{action}</div>
      {children}
    </section>
  );
}

/** Children list rows: status dot, name, progress bar, % (prototype dLevelList). */
function Rows({ rows, onOpen }: { rows: DrawerRow[]; onOpen: (k: string) => void }) {
  const t = useT();
  if (!rows.length) return <p className="m-0 text-[14px] text-mut">{t("drawer.none")}</p>;
  return (
    <ul className="m-0 flex list-none flex-col p-0">
      {rows.map((r) => (
        <li key={r.key} className="border-t border-bd-2 first:border-0">
          <button type="button" onClick={() => onOpen(r.key)} className="grid w-full grid-cols-[10px_1fr_auto] items-center gap-3 py-2.5 text-left hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-navy">
            <i aria-hidden className="h-2 w-2 rounded-full" style={{ background: `var(--st-${tk(r.status)}-dot)` }} />
            <span className="min-w-0"><span className="block truncate text-[14.5px] text-ink">{r.name}</span><span className="block truncate text-[12.5px] text-mut">{t(r.statusLabel)}{r.extra ? ` · ${/^\d{4}-\d\d-\d\d$/.test(r.extra) ? t("drawer.due", { date: new Date(r.extra).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) }) : r.extra}` : ""}</span></span>
            {r.progress != null ? <span className="flex items-center gap-2"><ProgressBar value={r.progress} status={r.status} width={70} label={r.name} /><b className="w-10 text-right text-[14px] text-ink">{r.progress}%</b></span> : <span />}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Progress vs pace ring (prototype selPanel). */
function Pace({ pace }: { pace: NonNullable<ItemDetailVM["pace"]> }) {
  const t = useT();
  const r = 34, c = 2 * Math.PI * r;
  const st: Status = pace.delta >= 0 ? "on_track" : pace.delta >= -15 ? "at_risk" : "off_track";
  return (
    <div className="flex items-center gap-5">
      <svg width="92" height="92" viewBox="0 0 92 92" role="img" aria-label={t("drawer.paceAria", { p: pace.progress, u: pace.used })}>
        <circle cx="46" cy="46" r={r} fill="none" stroke="var(--track)" strokeWidth="9" />
        <circle cx="46" cy="46" r={r} fill="none" stroke={`var(--st-${tk(st)}-dot)`} strokeWidth="9" strokeDasharray={`${(pace.progress / 100) * c} ${c}`} transform="rotate(-90 46 46)" strokeLinecap="round" />
        <line x1="46" y1="8" x2="46" y2="16" stroke="var(--ink)" strokeWidth="3" transform={`rotate(${(pace.used / 100) * 360} 46 46)`} />
        <text x="46" y="52" textAnchor="middle" fontSize="18" fontWeight="700" fill="var(--ink)">{pace.progress}%</text>
      </svg>
      <div className="flex flex-col gap-0.5">
        <b className="text-[22px]" style={{ color: `var(--st-${tk(st)}-tx)` }}>{pace.delta > 0 ? "+" : ""}{pace.delta} {t("drawer.pts")}</b>
        <span className="text-[14px] text-t2">{t(pace.delta >= 0 ? "drawer.ahead" : "drawer.behind", { u: pace.used })}</span>
        <span className="text-[12.5px] text-mut">{t("drawer.marker")}</span>
      </div>
    </div>
  );
}

/** The item detail drawer: slides in from the right over the page (prototype S.sel / S.drawer, renderDrawer). Driven by `?open=type:id`. */
export function ItemDrawerHost() {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const { selected, open, close } = useItem();
  const [vm, setVm] = useState<ItemDetailVM | null>(null);
  const [tab, setTab] = useState("overview");
  const [wide, setWide] = useState(false);
  const [editing, setEditing] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const fetchVm = useCallback(async (key: string) => {
    const x = await loadItem(slug, key);
    setVm(x);
    // From the Executive brief an initiative opens on what its money buys.
    if (x?.brief && window.location.pathname.endsWith("/lab/brief")) setTab((cur) => (cur === "overview" ? "outcomes" : cur));
  }, [slug]);
  useEffect(() => {
    if (!selected) { setVm(null); return; }
    if (!opener.current) opener.current = document.activeElement as HTMLElement | null;
    setTab("overview");
    void fetchVm(selected);
  }, [selected, fetchVm]);
  useEffect(() => { if (vm) heading.current?.focus(); }, [vm?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const reload = () => { if (selected) void fetchVm(selected); };
    window.addEventListener("bt-write", reload);
    return () => window.removeEventListener("bt-write", reload);
  }, [selected, fetchVm]);
  const shut = useCallback(() => { close(); setWide(false); const o = opener.current; opener.current = null; setTimeout(() => o?.focus(), 0); }, [close]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && selected && !document.querySelector('[role="dialog"]')) shut(); };
    // A click outside the drawer closes it, unless it opened another item or landed in a dialog, menu or toast.
    const onClick = (e: MouseEvent) => {
      const el = e.target as HTMLElement | null;
      if (!selected || !el?.isConnected || el.closest('[data-drawer], [role="dialog"], [role="menu"], [role="listbox"], [data-radix-popper-content-wrapper], [role="status"]')) return;
      if (performance.now() - lastOpen.at < 50) return; // this same click opened an item
      shut();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("click", onClick);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("click", onClick); };
  }, [selected, shut]);

  if (!selected || !vm || vm.key !== selected) return null;
  const tabs = [...(vm.brief ? [{ value: "outcomes", label: t("brief.tab.outcomes") }, { value: "money", label: t("brief.tab.money") }] : []), { value: "overview", label: t("drawer.overview") }, ...vm.levels.map((l) => ({ value: l.level, label: t(`drawer.level.${l.level}`), n: l.rows.length }))];
  const level = vm.levels.find((l) => l.level === tab);
  const person = (id?: string) => (id ? vm.people[id] : undefined);

  const details = (
    <Card title={t("drawer.details")} action={vm.edit || vm.task ? <Button onClick={() => setEditing(true)}><Icon name="pencil" size={15} />{t("common.edit")}</Button> : undefined}>
      <dl className="m-0 flex flex-col">
        {vm.details.map((d) => (
          <div key={d.labelKey} className="grid grid-cols-[120px_1fr] gap-3 border-t border-bd-2 py-2.5 text-[14.5px] first:border-0">
            <dt className="text-t2">{t(d.labelKey)}</dt>
            <dd className="m-0 text-right font-semibold text-navy">
              {d.href ? <Link href={`/${slug}/${d.href}`} className="font-semibold text-navy hover:underline">{d.value}</Link>
                : d.link ? <button type="button" onClick={() => open(d.link!)} className="text-right font-semibold text-navy hover:underline">{d.value}</button>
                : d.personId && person(d.personId) ? <span className="inline-flex items-center gap-2"><PersonAvatar initials={person(d.personId)!.initials} color={person(d.personId)!.color} size={20} />{d.value}</span> : d.value}
            </dd>
          </div>
        ))}
      </dl>
      {vm.task && (
        <div className="mt-2 flex items-end gap-3">
          <div className="flex-1"><Field label={t("plan.col.status")}><Select options={TASK_STATUSES.map((s) => ({ value: s, label: t(`taskStatus.${s}`) }))} value={vm.task.status} onChange={(v) => run(() => saveTask(slug, vm.task!.id, { status: v as TaskStatus }))} /></Field></div>
          {vm.task.status !== "done" && <Button variant="primary" onClick={() => run(() => saveTask(slug, vm.task!.id, { status: "done" }))}>{t("task.markDone")}</Button>}
        </div>
      )}
    </Card>
  );
  const first = vm.levels[0];
  const children = first && (
    <Card title={`${t(`drawer.level.${first.level}`)} · ${first.rows.length}`} testId="drawer-children"
      action={<span className="flex gap-2"><Button disabled title={t("drawer.soon")}>{t("drawer.addExisting")}</Button><Button disabled title={t("drawer.soon")}>{t("drawer.new")}</Button></span>}>
      <Rows rows={first.rows} onOpen={open} />
    </Card>
  );
  const pace = vm.pace && <Card title={t("drawer.pace")}><Pace pace={vm.pace} /></Card>;
  const activity = (
    <Card title={t("drawer.activity")}>
      {vm.activity.length ? (
        <ul className="m-0 flex list-none flex-col gap-2 p-0 text-[14px]">
          {vm.activity.map((a) => <li key={a.id} className="flex justify-between gap-3"><span className="text-t2">{t(`drawer.act.${a.kind}`, { who: person(a.actorId ?? undefined)?.name ?? "", field: a.field ?? "" })}</span><span className="whitespace-nowrap text-mut">{a.at}</span></li>)}
        </ul>
      ) : <p className="m-0 text-[14px] text-mut">{t("drawer.noActivity")}</p>}
    </Card>
  );

  return (
    <>
      <aside role="complementary" aria-label={t("drawer.label")} data-drawer={vm.key}
        className={cn("fixed right-0 top-0 z-[55] flex h-screen flex-col bg-[var(--bg)] shadow-pop motion-safe:animate-[drawer-in_.18s_ease-out]", wide ? "w-[min(880px,100vw)]" : "w-[420px]")}>
        <header className="bg-navy px-5 pb-4 pt-4 text-white">
          <div className="flex items-center gap-2.5">
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11.5px] font-extrabold uppercase tracking-[.1em] text-navy">{t(`drawer.type.${vm.type}`)}</span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[13px] font-semibold"><i aria-hidden className="h-[7px] w-[7px] rounded-full" style={{ background: `var(--st-${tk(vm.status)}-dot)` }} />{t(vm.statusLabel)}</span>
            <span className="flex-1" />
            <Link href={`/${slug}/map/cascade`} title={t("drawer.onMap")} aria-label={t("drawer.onMap")} className={cn("grid h-9 w-9 place-items-center rounded-btn border border-white/40 hover:bg-white/10", ring)}><Icon name="map" size={17} /></Link>
            {(vm.edit || vm.task) && <button type="button" onClick={() => setEditing(true)} title={t("common.edit")} aria-label={t("common.edit")} className={cn("grid h-9 w-9 place-items-center rounded-btn border border-white/40 hover:bg-white/10", ring)}><Icon name="pencil" size={17} /></button>}
            <button type="button" onClick={() => setWide(!wide)} aria-pressed={wide} title={t(wide ? "drawer.smaller" : "drawer.expand")} aria-label={t(wide ? "drawer.smaller" : "drawer.expand")} className={cn("grid h-9 w-9 place-items-center rounded-btn border border-white/40 hover:bg-white/10", ring)}><Icon name={wide ? "minimize" : "maximize"} size={17} /></button>
            <button type="button" onClick={shut} aria-label={t("drawer.close")} title={t("drawer.close")} className={cn("grid h-9 w-9 place-items-center rounded-btn hover:bg-white/10", ring)}><Icon name="x" size={20} /></button>
          </div>
          <h2 ref={heading} tabIndex={-1} className="m-0 mt-3 text-[22px] font-bold leading-tight outline-none">{vm.name}</h2>
          {vm.trail.length > 0 && <nav aria-label={t("drawer.trail")} className="mt-1 flex flex-wrap items-center gap-1 text-[13px] text-on-navy-2">{vm.trail.map((x, i) => <span key={x.key} className="flex items-center gap-1">{i > 0 && <span aria-hidden>›</span>}<button type="button" onClick={() => open(x.key)} className={cn("hover:underline", ring)}>{x.name}</button></span>)}</nav>}
          {vm.sub && <p className="m-0 mt-2 text-[13.5px] text-on-navy-2">{vm.sub}</p>}
        </header>
        {tabs.length > 1 && (
          <div role="tablist" aria-label={vm.name} className="flex gap-1 overflow-x-auto border-b border-bd bg-white px-3">
            {tabs.map((x) => (
              <button key={x.value} role="tab" aria-selected={tab === x.value} onClick={() => setTab(x.value)}
                className={cn("flex items-center gap-1.5 whitespace-nowrap border-b-[3px] px-2.5 py-3 text-[14.5px] font-semibold", tab === x.value ? "border-navy text-navy" : "border-transparent text-t2 hover:text-navy")}>
                {x.label}{"n" in x && <span className="rounded-full bg-soft px-1.5 text-[12px] text-t2">{x.n}</span>}
              </button>
            ))}
          </div>
        )}
        <div className="flex-1 overflow-y-auto p-4">
          {tab === "overview" ? (
            wide ? <div className="grid grid-cols-2 gap-4"><div className="flex flex-col gap-4">{details}{children}</div><div className="flex flex-col gap-4">{pace}{activity}</div></div>
              : <div className="flex flex-col gap-4">{details}{children}{pace}{activity}</div>
          ) : tab === "outcomes" && vm.brief ? <BriefOutcomes b={vm.brief} onOpen={open} />
            : tab === "money" && vm.brief ? <BriefMoney m={vm.brief.money} />
            : level && <Card title={`${t(`drawer.level.${level.level}`)} · ${level.rows.length}`}><Rows rows={level.rows} onOpen={open} /></Card>}
        </div>
      </aside>
      {editing && vm.edit && <PlanItemModal target={{ table: vm.edit.table, id: vm.edit.id, values: vm.edit.values }} onClose={() => setEditing(false)} people={vm.options.people} pillars={vm.options.pillars} />}
      {editing && vm.task && <TaskEdit onClose={() => setEditing(false)} />}
    </>
  );
}

/** Tasks are edited inline (status, Mark done); Edit just scrolls to those controls. */
function TaskEdit({ onClose }: { onClose: () => void }) {
  useEffect(() => { document.querySelector<HTMLSelectElement>('[data-drawer] select')?.focus(); onClose(); }, [onClose]);
  return null;
}

type Brief = NonNullable<ItemDetailVM["brief"]>;
const day = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const fmtN = (v: number, u: string) => (/^[€$£]/.test(u) ? `${u[0]}${v}${u.slice(1)}` : u === "%" ? `${v}%` : u ? `${v} ${u}` : `${v}`);

/** Executive brief: what the initiative's money buys — key results it moves (trend, share of the movement), next milestones, what it needs and feeds. */
function BriefOutcomes({ b, onOpen }: { b: Brief; onOpen: (k: string) => void }) {
  const t = useT();
  return (
    <div className="flex flex-col gap-4" data-testid="drawer-outcomes">
      <Card title={t("brief.krsMoves")}>
        {b.krs.length ? <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {b.krs.map((k) => (
            <li key={k.key} className="rounded-box border border-bd p-3">
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => onOpen(k.key)} className="min-w-0 flex-1 truncate text-left text-[15px] font-semibold text-ink hover:underline">{k.name}</button>
                <StatusPill status={k.status} dot label={t(`status.${k.status}`)} />
              </div>
              <div className="mt-1.5 flex items-center gap-3">
                <b className="text-[22px] leading-none">{fmtN(k.current, k.unitLabel)}</b>
                <span className="flex-1 text-[13px] text-t2">{t("brief.krOf", { target: fmtN(k.target, k.unitLabel), base: fmtN(k.baseline, k.unitLabel) })}</span>
                <Sparkline values={k.trend} color={`var(--st-${tk(k.status)}-dot)`} label={t("brief.trend", { name: k.name })} />
              </div>
              <p className="m-0 mt-2 text-[13.5px] text-t2">{t(`brief.share.${k.share}`)}</p>
            </li>
          ))}
        </ul> : <p className="m-0 text-[14px] text-mut">{t("drawer.none")}</p>}
      </Card>
      <Card title={t("brief.milestones")}>
        {b.milestones.length ? <ul className="m-0 flex list-none flex-col p-0">
          {b.milestones.map((m) => (
            <li key={m.date + m.name} className="grid grid-cols-[14px_64px_1fr_auto] items-center gap-2 border-t border-bd-2 py-2 text-[14px] first:border-0">
              <i aria-hidden className="h-2.5 w-2.5 rotate-45" style={{ background: `var(--st-${tk(m.status)}-dot)` }} /><span className="text-t2">{day(m.date)}</span><span className="min-w-0 truncate">{m.name}</span><StatusPill status={m.status} dot label={t(`status.${m.status}`)} />
            </li>
          ))}
        </ul> : <p className="m-0 text-[14px] text-mut">{t("brief.noMilestones")}</p>}
      </Card>
      <Card title={t("brief.deps")}>
        {b.deps.length ? <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {b.deps.map((d) => (
            <li key={d.dir + d.key} className="flex gap-2 text-[14px]">
              <Icon name={d.dir === "needs" ? "arrow-down" : "arrow-up"} size={15} className="mt-0.5 shrink-0 text-t2" />
              <span>{t(`brief.dep.${d.dir}`)} <button type="button" onClick={() => onOpen(d.key)} className="font-semibold text-navy hover:underline">{d.name}</button>{d.note ? ` — ${d.note}` : ""}</span>
            </li>
          ))}
        </ul> : <p className="m-0 text-[14px] text-mut">{t("brief.noDeps")}</p>}
      </Card>
    </div>
  );
}

/** Executive brief: the initiative's money — actual against plan to date, the year's plan, and plan vs actual per month. */
function BriefMoney({ m }: { m: Brief["money"] }) {
  const t = useT();
  const tone = m.health === "on_plan" ? "on_track" : m.health === "watch" ? "at_risk" : "off_track";
  return (
    <div className="flex flex-col gap-4" data-testid="drawer-money">
      <Card title={t("brief.moneyTitle")}>
        <div className="grid grid-cols-3 gap-3">
          {[[t("brief.actual"), eur(m.actual)], [t("brief.planToDate"), eur(m.planToDate)], [t("brief.planYear"), eur(m.planYear)]].map(([l, v]) => (
            <div key={l} className="flex flex-col"><span className="text-[12.5px] text-t2">{l}</span><b className="text-[20px]">{v}</b></div>
          ))}
        </div>
        <div className="mt-3 flex items-center gap-2"><StatusPill status={tone} dot label={t(`brief.health.${m.health}`)} /><span className="text-[14px] text-t2">{t("brief.vsPlan", { v: `${m.variance > 0 ? "+" : ""}${m.variance}` })}</span></div>
      </Card>
      <Card title={t("brief.byMonth")}>
        <PlanActualBars height={120} label={t("brief.byMonth")} rows={m.months.map((x) => ({ key: x.month, label: new Date(`${x.month}-15`).toLocaleDateString("en-GB", { month: "narrow" }), plan: x.plan, actual: x.actual,
          title: t(x.actual == null ? "brief.tipPlan" : "brief.tip", { m: new Date(`${x.month}-15`).toLocaleDateString("en-GB", { month: "short" }), p: eur(x.plan), a: eur(x.actual ?? 0) }) }))} />
      </Card>
    </div>
  );
}
