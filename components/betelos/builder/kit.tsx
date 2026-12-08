"use client";
import { useState } from "react";
import { ConfirmDelete } from "../Modal";
import { PersonAvatar } from "../PersonAvatar";
import { StatusPill } from "../StatusPill";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { cn } from "../cn";
import { addPlanItem, deletePillar, deletePlanItem, saveFoundation, updatePlanItem, type PlanTable } from "@/lib/db/strategyActions";
import { deleteTask, saveTask } from "@/lib/db/peopleActions";
import { saveKpi } from "@/lib/db/builderActions";
import type { BuilderData } from "@/lib/db/builder";
import type { Status } from "@/lib/domain/enums";

export type D = BuilderData;
export type Pillar = D["pillars"][number];
export type Obj = D["objectives"][number];
export type Kr = D["krs"][number];
export type Ini = D["initiatives"][number];
export type Task = D["tasks"][number];
export type Kind = "pillar" | "objective" | "key_result" | "initiative" | "task" | "kpi";
export const TABLE: Record<Exclude<Kind, "task" | "kpi">, PlanTable> = { pillar: "pillars", objective: "objectives", key_result: "keyResults", initiative: "initiatives" };

/** Every write a builder view makes: plan items through updatePlanItem/addPlanItem/deletePlanItem, tasks through saveTask, the ambition through saveFoundation. */
export function useOps() {
  const { slug } = useApp();
  const { run } = useWrite();
  return {
    set: (k: Kind, id: string, patch: Record<string, unknown>) => run(() => (k === "task" ? saveTask(slug, id, patch) : updatePlanItem(slug, TABLE[k as keyof typeof TABLE], id, patch))),
    add: (k: Kind, values: Record<string, unknown>) => run(() => (k === "task"
      ? saveTask(slug, null, { ownerId: null, workspaceId: null, sprintId: null, priority: null, due: null, ...values } as never)
      : addPlanItem(slug, TABLE[k as keyof typeof TABLE], values))),
    del: (k: Kind, id: string) => run(() => (k === "task" ? deleteTask(slug, id) : k === "pillar" ? deletePillar(slug, id, null) : deletePlanItem(slug, TABLE[k as keyof typeof TABLE], id))),
    vision: (text: string) => run(() => saveFoundation(slug, { vision: text })),
    kpi: (id: string, patch: Parameters<typeof saveKpi>[2]) => run(() => saveKpi(slug, id, patch)),
  };
}

/** The name of a new item of a kind ("New key result"). */
export const useNewName = () => { const t = useT(); return (k: Kind) => t(`sb.new.${k}`); };

/** Text edited in place: saves on blur or Enter (onEnter then runs, e.g. to add a sibling). Escape restores. */
export function Editable({ value, onSave, label, onEnter, className, disabled, multiline, rows = 2, autoFocus, onDone }: { value: string; onSave: (v: string) => void; label: string; onEnter?: () => void; className?: string; disabled?: boolean; multiline?: boolean; rows?: number; autoFocus?: boolean; onDone?: () => void }) {
  const [v, setV] = useState(value);
  const [prev, setPrev] = useState(value);
  if (prev !== value) { setPrev(value); setV(value); }
  const save = () => { const x = v.trim(); if (x && x !== value) onSave(x); else setV(value); };
  const common = {
    "aria-label": label, value: v, disabled, title: v,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV(e.target.value),
    autoFocus, onBlur: () => { save(); onDone?.(); },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !(multiline && e.shiftKey)) { e.preventDefault(); save(); (e.target as HTMLElement).blur(); onEnter?.(); }
      if (e.key === "Escape") { setV(value); (e.target as HTMLElement).blur(); }
    },
    className: cn("min-w-0 rounded border border-transparent bg-transparent px-1 py-0.5 text-inherit outline-none hover:border-bd focus:border-navy focus:bg-white disabled:hover:border-transparent", className),
  };
  return multiline ? <textarea rows={rows} {...common} className={cn(common.className, "w-full resize-none")} /> : <input {...common} />;
}

/** Number cell edited in place. */
export function NumCell({ value, onSave, label, disabled }: { value: number; onSave: (v: number) => void; label: string; disabled?: boolean }) {
  return <Editable value={String(value)} label={label} disabled={disabled} className="w-[58px] text-right tabular-nums" onSave={(v) => { const n = Number(v.replace(",", ".")); if (!Number.isNaN(n)) onSave(n); }} />;
}

/** Date cell (YYYY-MM-DD) edited in place; empty clears it. */
export function DateCell({ value, onSave, label, disabled }: { value: string | null; onSave: (v: string | null) => void; label: string; disabled?: boolean }) {
  // Read-only: the date as text (or a dash), never an empty date field's placeholder.
  if (disabled) return <span title={label} className="px-0.5 text-[12.5px] text-t2">{value ? new Date(`${value}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—"}</span>;
  return <input type="date" aria-label={label} disabled={disabled} value={value ?? ""} onChange={(e) => onSave(e.target.value || null)}
    className="w-[116px] rounded border border-transparent bg-transparent px-0.5 py-0.5 text-[12.5px] text-t2 outline-none hover:border-bd focus:border-navy" />;
}

/** Owner as an avatar with a person picker over it. */
export function OwnerPick({ d, value, onSave, label, size = 22 }: { d: D; value: string | null; onSave: (id: string | null) => void; label: string; size?: number }) {
  const p = d.people.find((x) => x.id === value);
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }} title={p?.name}>
      {p ? <PersonAvatar initials={p.initials} color={p.color} size={size} /> : <span className="grid h-full w-full place-items-center rounded-full border border-dashed border-ibd text-[11px] text-mut">?</span>}
      <select aria-label={label} disabled={!d.canEdit} value={value ?? ""} onChange={(e) => onSave(e.target.value || null)} className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-default">
        <option value="">—</option>
        {d.people.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
      </select>
    </span>
  );
}
export function Person({ d, id, size = 20 }: { d: D; id: string | null; size?: number }) {
  const p = d.people.find((x) => x.id === id);
  return p ? <span title={p.name}><PersonAvatar initials={p.initials} color={p.color} size={size} /></span> : null;
}

const CHIP: Record<Kind, string> = { pillar: "pillar", objective: "objective", key_result: "key_result", initiative: "initiative", task: "ambition", kpi: "kpi" };
/** Type chip: Pillar · Obj · KR · Init · Task · KPI. */
export function TypeChip({ k }: { k: Kind }) {
  const t = useT();
  return <span className="inline-flex shrink-0 rounded px-1.5 py-px text-[11px] font-bold" style={{ background: `var(--chip-${CHIP[k]}-bg)`, color: `var(--chip-${CHIP[k]}-tx)` }}>{t(`sb.chip.${k}`)}</span>;
}

/** Status pill for any plan status, with its label. */
export function Pill({ s, pct }: { s: Status; pct?: number }) {
  const t = useT();
  return <StatusPill status={s} dot label={pct === undefined ? t(`status.${s}`) : `${t(`status.${s}`)} · ${pct}%`} />;
}

/** A small × that deletes an item after a confirm (everything is deletable, with a confirm). */
export function DeleteX({ k, id, name }: { k: Kind; id: string; name: string }) {
  const t = useT();
  const ops = useOps();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-label={t("sb.delete", { name })} title={t("common.delete")} onClick={() => setOpen(true)} className="grid h-6 w-6 shrink-0 place-items-center rounded text-[15px] leading-none text-mut opacity-0 hover:bg-soft hover:text-[var(--st-off-tx)] focus:opacity-100 group-hover:opacity-100">×</button>
      {open && <ConfirmDelete open onOpenChange={setOpen} title={t("plan.deleteTitle", { name })} body={t(k === "pillar" ? "sb.deletePillarBody" : k === "objective" ? "plan.deleteObjectiveBody" : "plan.deleteBody", { name })} onConfirm={() => ops.del(k, id)} />}
    </>
  );
}

/** A dashed "+ …" button that adds an item. */
export function AddButton({ label, onClick, className }: { label: string; onClick: () => void; className?: string }) {
  return <button type="button" onClick={onClick} className={cn("rounded-btn border border-dashed border-ibd px-2.5 py-1 text-left text-[13px] font-semibold text-navy hover:bg-soft", className)}>+ {label}</button>;
}

/** Children helpers. */
export const kids = (d: D) => ({
  objs: (pillarId: string) => d.objectives.filter((o) => o.pillarId === pillarId),
  krs: (objId: string) => d.krs.filter((k) => k.objectiveId === objId),
  inis: (objId: string) => d.initiatives.filter((i) => i.objectiveId === objId),
  tasks: (iniId: string) => d.tasks.filter((x) => x.initiativeId === iniId),
  kpis: (objId: string) => d.kpis.filter((x) => x.objectiveId === objId),
});
export const taskTone = (s: Task["status"]): Status => (s === "done" ? "completed" : s === "blocked" ? "off_track" : s === "to_do" ? "not_started" : "on_track");
export const fmtDay = (iso: string | null) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "");
