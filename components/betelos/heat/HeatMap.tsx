"use client";
import { useState } from "react";
import { Icon } from "../Icon";
import { TypeChip } from "../TypeChip";
import { StatusPill } from "../StatusPill";
import { ProgressBar } from "../ProgressBar";
import { PersonAvatar } from "../PersonAvatar";
import { useT } from "../Strings";
import { cn } from "../cn";
import type { HeatStatus } from "@/lib/domain/heatmap";
import type { HeatmapVM } from "@/lib/db/heatmap";
import type { Status } from "@/lib/domain/enums";

export type HeatRows = "both" | "ini" | "tasks" | "kpi";
export type HeatOpen = (kind: "initiative" | "task" | "kpi", id: string) => void;

/** Token key for a heat status; Late uses the Off track colours. */
const tk = (s: HeatStatus) => ({ on_track: "on", at_risk: "risk", off_track: "off", late: "off", completed: "done", not_started: "ns" } as const)[s];
const pill = (s: HeatStatus): Status => (s === "late" ? "off_track" : s);
const date = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const ring = "outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2";

/** The heat-map grid: name column, one column per unit, health column; horizontal scroll with a fixed name column. */
export function HeatGrid({ units, children, label, template }: { units: number; children: React.ReactNode; label: string;
  /** Override the column template (default: name, one column per unit, health). */
  template?: string }) {
  return (
    <div className="overflow-x-auto pb-1">
      <div role="table" aria-label={label} className="flex min-w-full flex-col" style={{ ["--hm-cols" as string]: template ?? `minmax(250px,1.9fr) repeat(${units},minmax(84px,1fr)) minmax(180px,1.3fr)` }}>{children}</div>
    </div>
  );
}
/** One row of the heat-map grid. */
export function HeatRow({ children, kind = "item", name }: { children: React.ReactNode; kind?: "head" | "item" | "task"; name?: string }) {
  return <div role="row" data-kind={kind} data-name={name} className={cn("grid items-stretch gap-2 py-[7px]", kind !== "head" && "border-t border-bd-2")} style={{ gridTemplateColumns: "var(--hm-cols)" }}>{children}</div>;
}
const Row = HeatRow;
/** The sticky first cell of a row (the row's name). */
export const HeatName = ({ children, indent = 0 }: { children: React.ReactNode; indent?: number }) => (
  <div role="rowheader" className="sticky left-0 z-[1] flex min-w-0 items-center gap-1 bg-white" style={{ paddingLeft: indent }}>{children}</div>
);

/** One status cell (a button), or the striped no-part cell. */
export function HeatCell({ status, top, sub, label, onClick, task = false, noPart }: { status: HeatStatus | null; top?: React.ReactNode; sub?: React.ReactNode; label: string; onClick?: () => void; task?: boolean; noPart: string }) {
  if (!status) return <div role="cell"><span role="img" aria-label={noPart} className={cn("block h-full rounded-btn", task ? "min-h-10 opacity-55" : "min-h-[50px]")} style={{ background: "repeating-linear-gradient(135deg,var(--hatch-a) 0 6px,var(--hatch-b) 6px 12px)" }} /></div>;
  const k = tk(status);
  return (
    <div role="cell" className="min-w-0">
      <button type="button" onClick={onClick} data-status={status}
        className={cn("flex h-full w-full min-w-0 flex-col justify-center gap-[3px] rounded-btn border text-left hover:shadow-pop", task ? "min-h-10 px-[9px] py-[5px]" : "min-h-[50px] px-[9px] py-[7px]", ring)}
        style={{ background: `var(--st-${k}-bg)`, borderColor: `color-mix(in srgb, var(--st-${k}-dot) 27%, transparent)` }}>
        <span className="flex items-center gap-1.5 truncate text-[12.5px] font-bold" style={{ color: `var(--st-${k}-tx)` }}><i aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: `var(--st-${k}-dot)` }} />{top}</span>
        {sub && <span className="flex items-center gap-1 truncate text-[12.5px] text-t2">{sub}</span>}
        <span className="sr-only">, {label}</span>
      </button>
    </div>
  );
}

/**
 * A cell that lists what sits in it (Lab › Planner heat map): tinted by the worst status of its items, a count on top, then each
 * item as a line you can open; an empty cell is striped and can offer an add button.
 */
export function HeatListCell({ status, count, items, onPick, selected, onAdd, addLabel, emptyLabel, max = 5, moreLabel, lessLabel }: {
  status: HeatStatus | null; count: string; items: { id: string; name: string; status: HeatStatus; onOpen: () => void; on?: boolean }[];
  onPick?: () => void; selected?: boolean; onAdd?: () => void; addLabel?: string; emptyLabel: string;
  /** Show this many items, then a "+ n more" toggle. */
  max?: number; moreLabel?: (n: number) => string; lessLabel?: string;
}) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, max);
  if (!items.length) return (
    <div role="cell" className="min-w-0">
      <div className="grid h-full min-h-[90px] place-items-center rounded-btn" style={{ background: "repeating-linear-gradient(135deg,var(--hatch-a) 0 6px,var(--hatch-b) 6px 12px)" }}>
        {onAdd ? <button type="button" onClick={onAdd} className={cn("rounded-btn px-2 py-1 text-[13px] font-semibold text-navy hover:bg-white", ring)}>+ {addLabel}</button> : <span className="sr-only">{emptyLabel}</span>}
      </div>
    </div>
  );
  const k = tk(status ?? "not_started");
  return (
    <div role="cell" className="min-w-0">
      <div onClick={(e) => { if (!(e.target as HTMLElement).closest("button")) onPick?.(); }} data-status={status} data-selected={selected || undefined}
        className={cn("flex h-full min-h-[90px] flex-col gap-1 rounded-btn border p-2", onPick && "cursor-pointer", selected && "ring-2 ring-navy")}
        style={{ background: `var(--st-${k}-bg)`, borderColor: `color-mix(in srgb, var(--st-${k}-dot) 27%, transparent)` }}>
        <span className="flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-[.06em]" style={{ color: `var(--st-${k}-tx)` }}><i aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: `var(--st-${k}-dot)` }} />{count}</span>
        {shown.map((x) => (
          <button key={x.id} type="button" onClick={x.onOpen} data-heat-item={x.name}
            className={cn("flex items-start gap-1.5 rounded px-1.5 py-1 text-left text-[12.5px] leading-snug", x.on ? "bg-navy font-semibold text-white" : "bg-white/70 text-ink hover:bg-white", ring)}>
            <i aria-hidden className="mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: `var(--st-${tk(x.status)}-dot)` }} />{x.name}
          </button>
        ))}
        {items.length > max && moreLabel && <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className={cn("self-start rounded px-1 text-[12px] font-semibold text-t2 hover:text-navy", ring)}>{all ? lessLabel : moreLabel(items.length - max)}</button>}
        {onAdd && <button type="button" onClick={onAdd} className={cn("self-start rounded px-1 text-[12px] font-semibold text-navy hover:underline", ring)}>+ {addLabel}</button>}
      </div>
    </div>
  );
}

/** Health column: status pill, progress, latest note (2 lines) and next step; or a line of text for tasks. */
export function HealthCell({ status, label, progress, progressLabel, progressText, note, next, children }: { status?: HeatStatus; label?: string; progress?: number; progressLabel?: string; progressText?: React.ReactNode; note?: React.ReactNode; next?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div role="cell" className="flex min-w-0 flex-col justify-center gap-[5px]">
      {status && <span className="self-start"><StatusPill status={pill(status)} dot label={label ?? ""} /></span>}
      {progress !== undefined && status && <span className="flex items-center gap-2 text-[12.5px]"><ProgressBar value={progress} status={pill(status)} width={90} label={progressLabel} />{progressText ?? <b className="text-ink">{progress} %</b>}</span>}
      {note && <span className="line-clamp-2 text-[12.5px] text-t2">{note}</span>}
      {next && <span className="truncate text-[12.5px] text-mut">{next}</span>}
      {children}
    </div>
  );
}

/** Plan › Heat map body: the rows for the chosen mode and filters, then the legend. Writes nothing. */
export function HeatmapView({ vm, rows, objective, pillar, q, onOpen, onUnit }: { vm: HeatmapVM; rows: HeatRows; objective: string; pillar: string; q: string; onOpen: HeatOpen; onUnit: (unitId: string) => void }) {
  const t = useT();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const s = q.trim().toLowerCase();
  const name = (id: string | null) => (id ? vm.people[id]?.name ?? "" : "");
  const hit = (...xs: string[]) => !s || xs.some((x) => x.toLowerCase().includes(s));
  const who = (id: string | null, size = 18) => { const p = id ? vm.people[id] : null; return p ? <><PersonAvatar initials={p.initials} color={p.color} size={size} />{p.name}</> : null; };
  const statusLabel = (h: HeatStatus) => (h === "late" ? t("heat.late") : t(`status.${h}`));
  const cellLabel = (item: string, unit: string, h: HeatStatus) => t("heat.cellLabel", { item, unit, status: statusLabel(h) });
  const noPart = t("heat.noPart");
  const pillars = vm.pillars.filter((p) => !pillar || p.id === pillar);
  let count = 0;

  const body = rows === "kpi" ? null : pillars.map((p) => {
    const inis = vm.initiatives.filter((i) => i.pillarId === p.id && (!objective || i.objectiveId === objective))
      .filter((i) => hit(i.name, name(i.ownerId)) || i.tasks.some((x) => hit(x.name, name(x.ownerId))));
    if (!inis.length) return null;
    count += inis.length;
    return (
      <div key={p.id} role="rowgroup" data-pillar={p.name}>
        <div role="row" className="flex items-center gap-2.5 border-t border-bd-2 bg-[var(--bg)] px-1.5 py-2">
          <span role="rowheader" className="flex items-center gap-2.5"><TypeChip type="pillar" label={t("plan.type.pillar")} /><b className="text-ink">{p.name}</b><span className="text-[13px] text-mut">{p.progress} %</span></span>
        </div>
        {inis.map((i) => {
          const tasks = i.tasks.filter((x) => !s || hit(x.name, name(x.ownerId)) || hit(i.name));
          const isOpen = rows === "tasks" ? true : rows === "ini" ? false : open[i.id] ?? i.open;
          return (
            <div key={i.id} data-initiative={i.name} data-open={isOpen}>
              {rows !== "tasks" && (
                <Row>
                  <HeatName>
                    {tasks.length && rows !== "ini"
                      ? <button type="button" aria-expanded={isOpen} aria-label={t(isOpen ? "heat.collapse" : "heat.expand", { name: i.name })} onClick={() => setOpen({ ...open, [i.id]: !isOpen })} className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-btn text-mut hover:bg-soft", ring)}><Icon name={isOpen ? "chevron-down" : "chevron-right"} size={15} /></button>
                      : <span className="w-7 shrink-0" />}
                    <span className="flex min-w-0 flex-col gap-[3px]">
                      <button type="button" onClick={() => onOpen("initiative", i.id)} className={cn("truncate text-left text-[14.5px] font-bold text-ink hover:underline", ring)}>{i.name}</button>
                      <span className="flex items-center gap-1.5 truncate text-[12.5px] text-mut">{who(i.ownerId, 20)}{vm.objectives.find((o) => o.id === i.objectiveId) ? ` · ${vm.objectives.find((o) => o.id === i.objectiveId)!.name}` : ""}</span>
                    </span>
                  </HeatName>
                  {vm.columns.map((u, n) => {
                    const c = i.cells[n]!;
                    if (!c) return <HeatCell key={u.id} status={null} label="" noPart={noPart} />;
                    const note = c.note.kind === "late" ? t("heat.note.late", { n: c.note.n }) : c.note.kind === "done" ? t("heat.note.done", { n: c.note.n }) : c.note.kind === "next" ? t("heat.note.next", { date: date(c.note.due) }) : c.note.kind === "own" ? statusLabel(c.note.status).toLowerCase() : t(`heat.note.${c.note.kind}`);
                    const sub = [c.owner && c.tasks ? t("heat.owner") : "", note].filter(Boolean).join(" · ");
                    const top = c.tasks ? t(c.tasks === 1 ? "heat.task" : "heat.tasks", { n: c.tasks }) : t("heat.owner");
                    return <HeatCell key={u.id} status={c.status} top={top} sub={sub} label={cellLabel(i.name, u.name, c.status)} onClick={() => onOpen("initiative", i.id)} noPart={noPart} />;
                  })}
                  <HealthCell status={i.heat} label={statusLabel(i.heat)} progress={i.progress} progressLabel={i.name}
                    note={i.checkIn ? i.checkIn.note : <span className="text-mut">{t("heat.noCheckIn")}</span>}
                    next={i.checkIn?.next ? <><b>{t("heat.next")}</b> {i.checkIn.next}</> : undefined} />
                </Row>
              )}
              {isOpen && rows !== "ini" && tasks.map((x) => (
                <Row key={x.id} kind="task" name={x.name}>
                  <HeatName indent={rows === "tasks" ? 8 : 44}>
                    <span className="flex min-w-0 flex-col gap-[3px]">
                      <button type="button" onClick={() => onOpen("task", x.id)} className={cn("truncate text-left text-[14px] font-medium hover:underline", x.done ? "text-mut line-through" : "text-ink", ring)}>{x.name}</button>
                      <span className="flex items-center gap-1.5 truncate text-[12.5px] text-mut">{who(x.ownerId)}{rows === "tasks" ? ` · ${i.name}` : ""}</span>
                    </span>
                  </HeatName>
                  {vm.columns.map((u, n) => {
                    const st = x.cells[n]!;
                    const top = st === "late" ? t("heat.late") : st === "completed" ? t("heat.done") : st ? statusLabel(st) : "";
                    return <HeatCell key={u.id} task status={st} top={top} sub={who(x.ownerId, 16)} label={st ? cellLabel(x.name, u.name, st) : ""} onClick={() => onOpen("task", x.id)} noPart={noPart} />;
                  })}
                  <HealthCell>
                    <span data-due={x.name} className={cn("text-[12.5px]", x.heat === "late" ? "font-bold text-[var(--st-off-tx)]" : "text-t2")}>
                      {x.done ? t("heat.done") : x.heat === "late" && x.due ? t(x.daysLate === 1 ? "heat.dayLate" : "heat.daysLate", { n: x.daysLate, date: date(x.due) }) : x.due ? t("heat.due", { date: date(x.due) }) : t("heat.noDue")}
                    </span>
                  </HealthCell>
                </Row>
              ))}
            </div>
          );
        })}
      </div>
    );
  });

  const fmt = (v: number, u: string) => `${v.toLocaleString("en-GB")}${u === "%" ? " %" : u ? ` ${u}` : ""}`;
  const kpiBody = (() => {
    if (rows !== "kpi") return null;
    const ks = vm.kpis.filter((k) => (!objective || k.objectiveId === objective) && hit(k.name, name(k.ownerId)));
    const groups: { id: string; title: React.ReactNode; items: typeof ks }[] = pillars.map((p) => ({ id: p.id, title: <><TypeChip type="pillar" label={t("plan.type.pillar")} /><b className="text-ink">{p.name}</b><span className="text-[13px] text-mut">{p.progress} %</span></>, items: ks.filter((k) => k.pillarId === p.id) }));
    if (!pillar) groups.push({ id: "none", title: <><TypeChip type="kpi" label={t("heat.kpi")} /><b className="text-ink">{t("heat.notLinked")}</b></>, items: ks.filter((k) => !k.pillarId) });
    count = ks.filter((k) => !pillar || k.pillarId === pillar).length;
    return groups.filter((g) => g.items.length).map((g) => (
      <div key={g.id} role="rowgroup" data-pillar={g.id === "none" ? "none" : vm.pillars.find((p) => p.id === g.id)?.name}>
        <div role="row" className="flex items-center gap-2.5 border-t border-bd-2 bg-[var(--bg)] px-1.5 py-2"><span role="rowheader" className="flex items-center gap-2.5">{g.title}</span></div>
        {g.items.map((k) => (
          <Row key={k.id} kind="item" name={k.name}>
            <HeatName indent={8}>
              <span className="flex min-w-0 flex-col gap-[3px]">
                <span className="flex min-w-0 items-center gap-2"><TypeChip type="kpi" label={t("heat.kpi")} /><button type="button" onClick={() => onOpen("kpi", k.id)} className={cn("truncate text-left text-[14.5px] font-bold text-ink hover:underline", ring)}>{k.name}</button></span>
                <span className="flex items-center gap-1.5 truncate text-[12.5px] text-mut">{who(k.ownerId, 20)}{k.frequency ? ` · ${k.frequency}` : ""} · {t("heat.target", { v: fmt(k.target, k.unitLabel) })}</span>
              </span>
            </HeatName>
            {vm.columns.map((u, n) => {
              const c = k.cells[n]!;
              return <HeatCell key={u.id} status={c?.status ?? null} top={c ? fmt(c.value, k.unitLabel) : undefined} sub={c ? t("heat.ofTarget", { n: c.attainment }) : undefined} label={c ? cellLabel(k.name, u.name, c.status) : ""} onClick={() => onOpen("kpi", k.id)} noPart={noPart} />;
            })}
            <HealthCell status={k.status} label={statusLabel(k.status)} progress={k.attainment} progressLabel={k.name}
              note={<span data-change={k.name}>{k.change.delta ? <b style={{ color: k.change.good ? "var(--st-on-tx)" : "var(--st-off-tx)" }}>{k.change.delta > 0 ? "▲" : "▼"} {fmt(Math.abs(k.change.delta), k.unitLabel)}</b> : null}{k.change.delta ? ` ${t("heat.sinceLast")}` : t("heat.noChange")} · {t("heat.updated", { date: date(k.updated) })}</span>}
              next={k.drives ? t("heat.drives", { name: k.drives }) : undefined}
              progressText={<span className="text-t2" data-value={k.name}><b className="text-ink">{fmt(k.value, k.unitLabel)}</b> / {fmt(k.target, k.unitLabel)}</span>} />
          </Row>
        ))}
      </div>
    ));
  })();

  const scope = t(`heat.scope.${vm.scopeKind}`);
  return (
    <div className="pt-2">
      <HeatGrid units={vm.columns.length} label={t("plan.view.heatmap")}>
        <Row kind="head">
          <div role="columnheader" className="sticky left-0 z-[1] flex flex-col justify-end gap-1 bg-white text-[13px]">
            <span className="self-start">{rows === "kpi" ? <TypeChip type="kpi" label={t("heat.kpi")} /> : <TypeChip type="initiative" label={t("plan.type.initiative")} />}</span>
            <span className="text-mut" data-testid="heat-count">{t(rows === "kpi" ? "heat.countKpi" : "heat.count", { n: count })}</span>
          </div>
          {vm.columns.map((u) => (
            <div key={u.id} role="columnheader" data-unit={u.name} className="flex min-w-0 flex-col justify-end gap-1">
              <button type="button" title={t("heat.openUnit", { name: u.name })} onClick={() => onUnit(u.id)} className={cn("truncate text-left text-[13px] font-bold text-t2 hover:underline", ring)}>{u.name}</button>
              <span className="flex items-center gap-1 truncate text-[12.5px] text-mut">{who(u.leadId)}</span>
            </div>
          ))}
          <div role="columnheader" className="flex items-end text-[13px] font-bold text-t2">{t("heat.health")}</div>
        </Row>
        {count ? (kpiBody ?? body) : <div role="row"><p role="cell" className="m-0 py-3.5 text-mut">{t(rows === "kpi" ? "heat.emptyKpi" : "heat.empty")}</p></div>}
      </HeatGrid>
      <ul aria-label={t("heat.legend")} className="m-0 mt-3.5 flex list-none flex-wrap items-center gap-3.5 p-0 text-[13px] text-mut">
        {(["on_track", "at_risk", "off_track", "completed", "not_started"] as const).map((x) => (
          <li key={x} className="inline-flex items-center gap-1.5"><i aria-hidden className="h-2 w-2 rounded-full" style={{ background: `var(--st-${tk(x)}-dot)` }} />{x === "off_track" ? t("heat.legend.offLate") : t(`status.${x}`)}</li>
        ))}
        <li className="inline-flex items-center gap-1.5"><i aria-hidden className="h-3.5 w-[22px] rounded" style={{ background: "repeating-linear-gradient(135deg,var(--hatch-a) 0 4px,var(--hatch-b) 4px 8px)" }} />{t("heat.legend.none", { scope })}</li>
      </ul>
    </div>
  );
}
