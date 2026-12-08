"use client";
import { useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { useItem } from "../drawer/useItem";
import { PersonAvatar } from "../PersonAvatar";
import { LegendItem, useOverviewBig } from "../overview/OverviewBox";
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
export function NeedsYou({ d }: { d: PlannerData }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const { open } = useItem();
  const big = useOverviewBig();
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
    <div data-testid="lab-needs" className="flex flex-col gap-2">
      <b className="text-[17px]">{t("lab.needs.title")}</b>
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
