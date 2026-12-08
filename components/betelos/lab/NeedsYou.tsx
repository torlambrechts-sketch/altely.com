"use client";
import { useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { useItem } from "../drawer/useItem";
import { PersonAvatar } from "../PersonAvatar";
import { LegendItem, OverviewPanel, OverviewRow, useOverviewBig } from "../overview/OverviewBox";
import { Icon } from "../Icon";
import { useOps } from "../builder/kit";
import { addDeptObjective } from "@/lib/db/deptActions";
import { BarList, CountBars } from "../overview/Charts";
import { cn } from "../cn";
import { fmtDay } from "../builder/kit";
import { saveTask } from "@/lib/db/peopleActions";
import { updateLink } from "@/lib/db/plannerActions";
import { groupNeeds, inUnit, needsYou, nextWeek, NEED_KINDS, type NeedItem, type NeedKind } from "@/lib/domain/labNeeds";
import type { PlannerData } from "@/lib/db/planner";

/** Colour of each kind on the navy box (overview tokens). */
const TONE: Record<NeedKind, string> = { overdue: "var(--ov-off)", decision: "var(--ov-warn)", no_owner: "var(--ov-warn)", checkin: "var(--on-navy)", due_today: "var(--ov-on)" };
/** People, and items per person, shown at normal size; double size shows everything. */
const FIRST = 5;
const PER = 3;

/**
 * Lab › Planner overview, "Needs you now": what is waiting on someone — overdue and unowned tasks, tasks due today, key results
 * without a recent check-in, and open decisions between strategies — grouped by the person who has to act, most blocking first.
 * One line per item with the one action that clears it.
 */
function NeedsList({ d }: { d: PlannerData }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const { open } = useItem();
  const big = true;
  const all = needsYou(d);
  // The unit chip: the unit I lead, otherwise the department with most items.
  const depts = d.units.filter((u) => u.parentId === d.company.rootId);
  const myUnit = d.units.find((u) => d.leadOf.includes(u.id))?.id
    ?? [...depts].sort((a, b) => all.filter((x) => inUnit(d.units, x.unitId, b.id)).length - all.filter((x) => inUnit(d.units, x.unitId, a.id)).length)[0]?.id ?? null;
  const [scope, setScope] = useState<"everyone" | "mine" | "unit">("everyone");
  const inScope = (x: NeedItem) => scope === "everyone" || (scope === "mine" ? x.personId === d.me : !!myUnit && inUnit(d.units, x.unitId, myUnit));
  const items = all.filter(inScope);
  const groups = groupNeeds(items);
  const shown = big ? groups : groups.slice(0, FIRST);
  const person = (id: string | null) => d.people.find((p) => p.id === id);
  const chips = [
    { key: "everyone" as const, label: t("lab.needs.everyone"), n: all.length },
    { key: "mine" as const, label: t("lab.needs.mine"), n: all.filter((x) => x.personId === d.me).length },
    ...(myUnit ? [{ key: "unit" as const, label: d.units.find((u) => u.id === myUnit)!.name, n: all.filter((x) => inUnit(d.units, x.unitId, myUnit)).length }] : []),
  ];
  const btn = "whitespace-nowrap rounded-btn border border-white/40 bg-white px-3 py-1 text-[13px] font-semibold text-navy hover:bg-sel";
  const action = (x: NeedItem) => {
    if (x.kind === "overdue") return <button type="button" className={btn} onClick={() => run(() => saveTask(slug, x.target.id, { due: nextWeek(d.today) }))}>{t("lab.needs.do.overdue")}</button>;
    if (x.kind === "checkin") return <button type="button" className={btn} onClick={() => open(`key_result:${x.target.id}`)}>{t("lab.needs.do.checkin")}</button>;
    if (x.kind === "due_today") return <button type="button" className={btn} onClick={() => open(`task:${x.target.id}`)}>{t("lab.needs.do.due_today")}</button>;
    if (x.kind === "decision") return <button type="button" className={btn} onClick={() => run(() => updateLink(slug, x.target.id, { reviewOn: nextWeek(d.today) }))}>{t("lab.needs.do.decision")}</button>;
    return (
      <select aria-label={t("lab.needs.assignTo", { name: x.name })} value="" onChange={(e) => e.target.value && run(() => saveTask(slug, x.target.id, { ownerId: e.target.value }))} className={cn(btn, "cursor-pointer")}>
        <option value="">{t("lab.needs.do.no_owner")}</option>
        {d.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
    );
  };
  const when = (x: NeedItem) => x.kind === "checkin" ? (x.days === null ? t("lab.needs.never") : t("lab.needs.days", { n: x.days })) : x.date ? fmtDay(x.date) : "—";
  return (
    <div data-testid="lab-needs-list" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 border-b border-white/15 pb-3">
        {chips.map((c) => (
          <button key={c.key} type="button" aria-pressed={scope === c.key} onClick={() => setScope(c.key)} data-scope={c.key}
            className={cn("rounded-full border px-3 py-1 text-[13.5px] font-semibold", scope === c.key ? "border-white bg-white text-navy" : "border-white/40 text-white hover:bg-white/10")}>{c.label} · {c.n}</button>
        ))}
        <span className="ml-auto flex flex-wrap items-center gap-3 text-[12.5px] text-on-navy-2">{NEED_KINDS.map((k) => <LegendItem key={k} color={TONE[k]} label={t(`lab.needs.kind.${k}`)} />)}</span>
      </div>
      {!groups.length && <p className="m-0 py-3 text-[14px] text-on-navy-2">{t("lab.needs.none")}</p>}
      {shown.map((g) => {
        const p = person(g.personId);
        return (
          <section key={g.personId ?? "none"} aria-label={p?.name ?? t("lab.needs.unassigned")} data-need-person={p?.name ?? "unassigned"} className="flex flex-col border-b border-white/15 pb-2">
            <span className="flex items-center gap-2 py-1.5">
              {p ? <PersonAvatar initials={p.initials} color={p.color} size={26} /> : <i aria-hidden className="h-[26px] w-[26px] rounded-full border border-dashed border-white/60" />}
              <b className="text-[15px]">{p?.name ?? t("lab.needs.unassigned")}</b>{p?.title && <span className="text-[13px] text-on-navy-2">{p.title}</span>}<span className="text-[13px] text-on-navy-2">· {g.items.length}</span>
            </span>
            {(big ? g.items : g.items.slice(0, PER)).map((x) => (
              <div key={x.key} data-need={x.key} className="grid grid-cols-[130px_minmax(0,1fr)_90px_auto] items-center gap-3 py-1 pl-9 text-[14px]">
                <span className="flex items-center gap-1.5 text-[13px] font-semibold" style={{ color: TONE[x.kind] }}><i aria-hidden className="h-2 w-2 rounded-full" style={{ background: TONE[x.kind] }} />{t(`lab.needs.kind.${x.kind}`)}</span>
                <span className="min-w-0 truncate"><b>{x.name}</b>{x.context && <span className="text-on-navy-2"> · {x.kind === "decision" ? t("lab.needs.askedBy", { unit: x.context }) : x.context}</span>}</span>
                <span className={cn("text-right text-[13px]", x.kind === "overdue" ? "font-semibold" : "text-on-navy-2")} style={x.kind === "overdue" ? { color: TONE.overdue } : undefined}>{when(x)}</span>
                <span className="flex justify-end">{action(x)}</span>
              </div>
            ))}
            {!big && g.items.length > PER && <span className="pl-9 text-[12.5px] text-on-navy-2">{t("lab.needs.moreItems", { n: g.items.length - PER })}</span>}
          </section>
        );
      })}
      <p className="m-0 text-[12.5px] text-on-navy-2">{groups.length > shown.length ? t("lab.needs.more", { n: groups.length - shown.length }) : t("lab.needs.footer")}</p>
    </div>
  );
}

/** Ask the Lab view below to show something (the numbers in the box filter the views). */
export const labPick = (patch: Record<string, string>) => { window.dispatchEvent(new CustomEvent("lab:pick", { detail: patch })); };

/**
 * Lab › Planner navy box, compact (as tall as Strategy › Plan's): six numbers — overdue, due this week, check-ins, decisions,
 * unowned, plan delivered — that filter the views when clicked; then "Needs you now" (top three, one action each), the most
 * loaded people and the pillars. Double size adds the full list grouped by person.
 */
export function NeedsYou({ d }: { d: PlannerData }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const { open } = useItem();
  const big = useOverviewBig();
  const items = needsYou(d);
  const open_ = d.tasks.filter((x) => x.status !== "done");
  const top = groupNeeds(items).flatMap((g) => g.items).sort((a, b) => NEED_KINDS.indexOf(a.kind) - NEED_KINDS.indexOf(b.kind)).slice(0, 3);
  const person = (id: string | null) => d.people.find((p) => p.id === id);
  const load = d.people.map((p) => ({ id: p.id, name: p.name, n: open_.filter((x) => x.ownerId === p.id).length, late: open_.filter((x) => x.ownerId === p.id && x.due && x.due < d.today).length }))
    .filter((r) => r.n).sort((a, b) => b.n - a.n).slice(0, 4);
  const tone = (s: string) => (s === "off_track" ? "var(--ov-off)" : s === "at_risk" ? "var(--ov-warn)" : s === "completed" ? "var(--ov-good)" : "var(--ov-on)");
  const quick = (x: NeedItem) => {
    const b = "whitespace-nowrap rounded-btn bg-white px-2 py-0.5 text-[12px] font-semibold text-navy hover:bg-sel";
    if (x.kind === "overdue") return <button type="button" className={b} onClick={() => run(() => saveTask(slug, x.target.id, { due: nextWeek(d.today) }))}>{t("lab.needs.do.overdue")}</button>;
    if (x.kind === "decision") return <button type="button" className={b} onClick={() => run(() => updateLink(slug, x.target.id, { reviewOn: nextWeek(d.today) }))}>{t("lab.needs.do.decision")}</button>;
    return <button type="button" className={b} onClick={() => open(`${x.target.type === "key_result" ? "key_result" : "task"}:${x.target.id}`)}>{t(x.kind === "checkin" ? "lab.needs.do.checkin" : "lab.needs.do.due_today")}</button>;
  };
  return (
    <div data-testid="lab-needs" className="flex flex-col gap-4">
      <GlanceTiles d={d} />
      <OverviewRow>{[
        <OverviewPanel key="now" title={t("lab.needs.title")} footer={items.length > top.length ? t("lab.ov.moreNeeds", { n: items.length - top.length }) : undefined}>
          {top.length ? top.map((x) => (
            <div key={x.key} data-need={x.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-[13.5px]">
              <span className="flex min-w-0 items-center gap-1.5"><i aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: TONE[x.kind] }} /><span className="truncate"><b>{x.name}</b><span className="text-on-navy-2"> · {person(x.personId)?.name ?? t("lab.needs.unassigned")}</span></span></span>
              {quick(x)}
            </div>
          )) : <span className="text-[13.5px] text-on-navy-2">{t("lab.needs.none")}</span>}
        </OverviewPanel>,
        <OverviewPanel key="load" title={t("lab.ov.load")} aside={<><LegendItem color="var(--ov-on)" label={t("lab.ov.open")} /><LegendItem color="var(--ov-off)" label={t("lab.ov.hasLate")} /></>}>
          <CountBars rows={load.map((r) => ({ id: r.id, name: `${r.name}${r.late ? ` · ${t("lab.ov.lateN", { n: r.late })}` : ""}`, n: r.n, color: r.late ? "var(--ov-off)" : "var(--ov-on)" }))} />
        </OverviewPanel>,
        <OverviewPanel key="pillars" title={t("lab.ov.pillars")}>
          <BarList rows={d.pillars.map((p) => ({ id: p.id, name: p.name, value: p.progress, color: tone(p.status) }))} />
        </OverviewPanel>,
      ]}</OverviewRow>
      {big && <div className="border-t border-white/15 pt-3"><NeedsList d={d} /></div>}
    </div>
  );
}

type Level = "pillar" | "objective" | "key_result" | "initiative" | "task" | "milestone";
const LEVELS: Level[] = ["pillar", "objective", "key_result", "initiative", "task", "milestone"];
const LEVEL_ICON: Record<Level, string> = { pillar: "building", objective: "target", key_result: "chart-line", initiative: "flag", task: "square-check", milestone: "diamond" };
const LEVEL_CHIP: Record<Level, string> = { pillar: "pillar", objective: "objective", key_result: "key_result", initiative: "initiative", task: "ambition", milestone: "kpi" };
/** The view each tile opens below. */
const LEVEL_PICK: Record<Level, Record<string, string>> = { pillar: { view: "columns", start: "pillar" }, objective: { view: "outline", start: "objective" }, key_result: { view: "kanban", level: "key_result" }, initiative: { view: "columns", start: "initiative" }, task: { view: "outline", start: "task" }, milestone: { view: "timeline", start: "objective" } };
const SEG: Record<string, string> = { completed: "var(--ov-on)", on_track: "var(--ov-good)", at_risk: "var(--ov-warn)", off_track: "var(--ov-off)", not_started: "var(--ov-change)", done: "var(--ov-on)", in_progress: "var(--ov-good)", in_review: "var(--ov-warn)", blocked: "var(--ov-off)", to_do: "var(--ov-change)" };

/** A thin bar split by status (counts per status, in the given order). */
function StatusBar({ counts, label }: { counts: [string, number][]; label: string }) {
  const total = counts.reduce((a, [, n]) => a + n, 0);
  if (!total) return null;
  return (
    <span role="img" aria-label={label} className="mt-auto flex h-[6px] overflow-hidden rounded-full bg-[var(--ov-track)]">
      {counts.filter(([, n]) => n).map(([s, n]) => <i key={s} style={{ width: `${(n / total) * 100}%`, background: SEG[s] }} className="h-full" />)}
    </span>
  );
}

/**
 * "Plan at a glance": one tile per level — pillars, objectives, key results, initiatives, tasks, milestones (key-result targets) —
 * with its count, what needs attention and a status bar. The tile opens that level in the view below; its + opens a short form
 * right under the tiles to create one, already placed under a parent.
 */
function GlanceTiles({ d }: { d: PlannerData }) {
  const t = useT();
  const [form, setForm] = useState<Level | null>(null);
  const objs = d.objectives;
  const openTasks = d.tasks.filter((x) => x.status !== "done");
  const by = <T,>(xs: T[], key: (x: T) => string, order: string[]): [string, number][] => order.map((s) => [s, xs.filter((x) => key(x) === s).length]);
  const ST = ["completed", "on_track", "at_risk", "off_track", "not_started"];
  const krAvg = d.krs.length ? Math.round(d.krs.reduce((a, k) => a + k.progress, 0) / d.krs.length) : 0;
  const due = (k: (typeof d.krs)[number]) => objs.find((o) => o.id === k.objectiveId)?.due ?? null;
  const upcoming = d.krs.filter((k) => { const x = due(k); return x && x >= d.today; }).sort((a, b) => due(a)!.localeCompare(due(b)!));
  const tiles: Record<Level, { n: number; sub: string; bar?: [string, number][] }> = {
    pillar: { n: d.pillars.length, sub: t("lab.gl.pillarSub", { a: d.pillars.filter((p) => objs.some((o) => o.pillarId === p.id)).length, n: d.pillars.length }), bar: by(d.pillars, (p) => p.status, ST) },
    objective: (() => { const bare = objs.filter((o) => !d.krs.some((k) => k.objectiveId === o.id)).length; return { n: objs.length, sub: bare ? t("lab.gl.objBare", { n: bare }) : t("lab.gl.objOk"), bar: by(objs, (o) => o.status, ST) }; })(),
    key_result: { n: d.krs.length, sub: t("lab.gl.krSub", { p: krAvg, n: d.krs.filter((k) => k.status === "at_risk" || k.status === "off_track").length }), bar: by(d.krs, (k) => k.status, ST) },
    initiative: { n: d.initiatives.length, sub: t("lab.gl.iniSub", { n: d.initiatives.filter((i) => i.status === "at_risk" || i.status === "off_track").length }), bar: by(d.initiatives, (i) => i.status, ST) },
    task: { n: d.tasks.length, sub: t("lab.gl.taskSub", { o: openTasks.filter((x) => x.due && x.due < d.today).length, n: openTasks.filter((x) => !x.due).length }), bar: by(d.tasks, (x) => x.status, ["done", "in_progress", "in_review", "blocked", "to_do"]) },
    milestone: { n: upcoming.length, sub: upcoming[0] ? t("lab.gl.mileSub", { name: upcoming[0].name, d: fmtDay(due(upcoming[0])) }) : t("lab.gl.mileNone") },
  };
  return (
    <div className="flex flex-col gap-3 border-b border-white/15 pb-4" data-testid="lab-glance">
      <div className="grid grid-cols-6 gap-2.5">
        {LEVELS.map((l) => {
          const x = tiles[l];
          return (
            <div key={l} data-tile={l} className={cn("relative flex min-h-[128px] flex-col gap-1 rounded-box border p-3 text-left", form === l ? "border-white bg-white/15" : "border-white/20 bg-white/5")}>
              <button type="button" onClick={() => labPick(LEVEL_PICK[l])} className="absolute inset-0 rounded-box outline-none hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-white" aria-label={t("lab.gl.show", { what: t(`lab.gl.${l}`) })} />
              <span className="pointer-events-none flex items-center justify-between">
                <span className="grid h-8 w-8 place-items-center rounded-btn" style={{ background: `var(--chip-${LEVEL_CHIP[l]}-bg)`, color: `var(--chip-${LEVEL_CHIP[l]}-tx)` }}><Icon name={LEVEL_ICON[l]} size={16} /></span>
              </span>
              <button type="button" aria-label={t("lab.gl.new", { what: t(`lab.gl.one.${l}`) })} aria-expanded={form === l} onClick={() => setForm(form === l ? null : l)}
                className={cn("absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-btn border", form === l ? "border-white bg-white text-navy" : "border-white/30 text-white hover:bg-white/10")}><Icon name="plus" size={15} /></button>
              <b className="pointer-events-none text-[24px] leading-tight">{x.n}</b>
              <span className="pointer-events-none text-[14px] font-semibold">{t(`lab.gl.${l}`)}</span>
              <span className="pointer-events-none text-[12.5px] leading-snug text-on-navy-2">{x.sub}</span>
              {x.bar && <StatusBar counts={x.bar} label={x.bar.filter(([, n]) => n).map(([s, n]) => `${n} ${s.replace("_", " ")}`).join(", ")} />}
            </div>
          );
        })}
      </div>
      {form && <GlanceForm d={d} level={form} onClose={() => setForm(null)} />}
    </div>
  );
}

/** The short create form under the tiles: name, where it goes, owner and dates; Create, or Create and add another. */
function GlanceForm({ d, level, onClose }: { d: PlannerData; level: Level; onClose: () => void }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const ops = useOps();
  const kind = level === "milestone" ? "key_result" : level;
  const parents = kind === "objective" ? d.pillars : kind === "key_result" || kind === "initiative" ? d.objectives : kind === "task" ? d.initiatives : [];
  const [v, setV] = useState({ name: "", parent: parents[0]?.id ?? "", unit: "", owner: "", start: "", due: "", baseline: "0", target: "100", unitLabel: "%" });
  const field = "h-9 w-full rounded-btn border border-white/30 bg-white px-2.5 text-[14px] text-ink outline-none focus:ring-2 focus:ring-white";
  const label = "flex min-w-0 flex-col gap-1 text-[12.5px] text-on-navy-2";
  const create = async (again: boolean) => {
    const name = v.name.trim(); if (!name) return;
    const owner = v.owner || null;
    let r;
    if (kind === "pillar") r = await ops.add("pillar", { name, description: "", ownerId: owner });
    else if (kind === "objective") r = v.unit ? await run(() => addDeptObjective(slug, v.unit, { name, pillarId: v.parent || null, supportsId: null, ownerId: owner })) : await ops.add("objective", { name, pillarId: v.parent || null, ownerId: owner, due: v.due || null });
    else if (kind === "key_result") r = await ops.add("key_result", { name, objectiveId: v.parent, ownerId: owner, baseline: Number(v.baseline), current: Number(v.baseline), target: Number(v.target), unitLabel: v.unitLabel, status: "not_started" });
    else if (kind === "initiative") r = await ops.add("initiative", { name, objectiveId: v.parent, ownerId: owner, start: v.start || null, due: v.due || null, status: "not_started", progress: 0 });
    else r = await ops.add("task", { name, initiativeId: v.parent, ownerId: owner, due: v.due || null });
    if (r && !r.ok) return;
    if (again) setV({ ...v, name: "" }); else onClose();
  };
  return (
    <form data-testid="lab-glance-form" className="flex flex-col gap-3 rounded-box border border-white/40 bg-white/10 p-3"
      onSubmit={(e) => { e.preventDefault(); void create(false); }} onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); onClose(); } }}>
      <span className="flex items-center gap-2"><Icon name={LEVEL_ICON[level]} size={16} /><b className="text-[15px]">{t("lab.gl.new", { what: t(`lab.gl.one.${level}`) })}</b><span className="ml-auto text-[12.5px] text-on-navy-2">{t("lab.gl.esc")}</span></span>
      <div className="grid gap-3" style={{ gridTemplateColumns: "minmax(0,2fr) minmax(0,1.6fr) minmax(0,1fr) repeat(2,minmax(0,0.9fr))" }}>
        <label className={label}>{t("lab.gl.name")}<input autoFocus className={field} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></label>
        {parents.length > 0 ? (
          <label className={label}>{t(`lab.gl.parent.${kind}`)}<select className={field} value={v.parent} onChange={(e) => setV({ ...v, parent: e.target.value })}>{parents.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        ) : <span />}
        <label className={label}>{t("lab.col.owner")}<select className={field} value={v.owner} onChange={(e) => setV({ ...v, owner: e.target.value })}><option value="">—</option>{d.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        {kind === "key_result" ? <>
          <label className={label}>{t("lab.gl.from")}<input type="number" className={field} value={v.baseline} onChange={(e) => setV({ ...v, baseline: e.target.value })} /></label>
          <label className={label}>{t("lab.gl.to")}<input type="number" className={field} value={v.target} onChange={(e) => setV({ ...v, target: e.target.value })} /></label>
        </> : kind === "objective" ? <>
          <label className={label}>{t("lab.unit")}<select className={field} value={v.unit} onChange={(e) => setV({ ...v, unit: e.target.value })}><option value="">{d.company.name}</option>{d.units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
          <label className={label}>{t("lab.col.due")}<input type="date" className={field} value={v.due} onChange={(e) => setV({ ...v, due: e.target.value })} /></label>
        </> : kind === "pillar" ? <><span /><span /></> : <>
          {kind === "initiative" ? <label className={label}>{t("lab.gl.start")}<input type="date" className={field} value={v.start} onChange={(e) => setV({ ...v, start: e.target.value })} /></label> : <span />}
          <label className={label}>{t("lab.col.due")}<input type="date" className={field} value={v.due} onChange={(e) => setV({ ...v, due: e.target.value })} /></label>
        </>}
      </div>
      <span className="flex justify-end gap-2">
        <button type="button" onClick={() => void create(true)} className="rounded-btn border border-white/50 px-3 py-1.5 text-[14px] font-semibold text-white hover:bg-white/10">{t("lab.gl.again")}</button>
        <button type="submit" className="rounded-btn bg-white px-4 py-1.5 text-[14px] font-semibold text-navy hover:bg-sel">{t("lab.gl.create")}</button>
      </span>
    </form>
  );
}
