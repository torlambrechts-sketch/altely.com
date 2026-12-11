"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { href } from "../nav";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { Button } from "../Button";
import { HeaderAction } from "../HeaderActions";
import { Modal, ConfirmDelete } from "../Modal";
import { Field, Select, TextInput, TextArea } from "../Field";
import { StatusPill } from "../StatusPill";
import { PersonAvatar } from "../PersonAvatar";
import { ProgressBar } from "../ProgressBar";
import { ListBox } from "../templates/ListBox";
import { DetailDrawer } from "../templates/DetailDrawer";
import { useItem } from "../drawer/useItem";
import { Discussion } from "../home/Discussion";
import type { Column } from "../DataTable";
import type { ThreadRow } from "../home/types";
import type { InitiativeRow } from "@/lib/db/initiatives";
import { createInitiative, updateInitiative, deleteInitiative } from "@/lib/db/initiativeActions";
import { INITIATIVE_STATUSES } from "@/lib/domain/initiatives";
import { TaskList } from "../TaskList";

/** F19: "6 of 14 done · 1 blocked" from the initiative's tasks, or "No tasks yet". */
export function taskSummary(t: (k: string, v?: Record<string, string | number>) => string, r: Pick<InitiativeRow, "tasksDone" | "tasksOpen" | "tasksBlocked">) {
  const all = r.tasksDone + r.tasksOpen;
  if (!all) return t("init.noTasks");
  return `${t("init.tasks", { done: r.tasksDone, all })}${r.tasksBlocked ? ` · ${t("init.blockedN", { n: r.tasksBlocked })}` : ""}`;
}

export const INIT_PILL = { not_started: "not_started", in_progress: "on_track", blocked: "off_track", done: "completed" } as const;
type P = { id: string; name: string; initials: string; color: string };
type Work = { id: string; person: P; initiatives: number; krs: number; hoursLeft: number };
type Cap = { id: string; name: string; planned: number; capacity: number; tone: "on" | "risk" | "off" | "ns" };
const CAP_BAR = { on: "on_track", risk: "at_risk", off: "off_track", ns: "not_started" } as const;
const hours = (n: number) => `${Math.round(n)} h`;

/** Strategy › Initiatives (F4): the work that should move key results, with status, tasks, hours and next milestone; and each person's workload. */
export function Initiatives({ rows, work, threads, units, capacity }: { rows: InitiativeRow[]; work: Work[]; threads: Record<string, ThreadRow[]>; units: { value: string; label: string }[]; capacity: Cap[] }) {
  const t = useT();
  const [adding, setAdding] = useState(false);
  const columns: Column<InitiativeRow>[] = [
    { key: "title", header: t("init.col.title"), sort: (r) => r.title, cell: (r) => <span className="flex flex-col py-1"><span className="text-sm text-fg">{r.title}</span><span className="text-xs text-fg-muted">{r.unitName}</span></span> },
    { key: "owner", header: t("okr.owner"), cell: (r) => (r.owner ? <span className="flex items-center gap-2 text-sm text-fg-2"><PersonAvatar initials={r.owner.initials} color={r.owner.color} size={24} />{r.owner.name}</span> : null) },
    { key: "status", header: t("init.col.status"), sort: (r) => r.status, cell: (r) => <StatusPill status={INIT_PILL[r.status]} label={t(`init.status.${r.status}`)} /> },
    { key: "tasks", header: t("init.col.tasks"), cell: (r) => <span className="text-sm text-fg-2" data-tasks>{taskSummary(t, r)}</span> },
    { key: "hours", header: t("init.col.hours"), cell: (r) => <span className="text-sm text-fg-2">{hours(r.spentHours)} / {hours(r.plannedHours)}</span> },
    { key: "milestone", header: t("init.col.milestone"), cell: (r) => <span className="text-sm text-fg-2">{r.milestone ? `${r.milestone}${r.milestoneDate ? ` · ${r.milestoneDate}` : ""}` : "—"}</span> },
    { key: "krs", header: t("init.col.krs"), align: "right", sort: (r) => r.krs.length, cell: (r) => <span className="text-sm text-fg-2">{r.krs.length}</span> },
  ];
  const wcols: Column<Work>[] = [
    { key: "person", header: t("init.col.person"), sort: (r) => r.person.name, cell: (r) => <span className="flex items-center gap-2 text-sm text-fg"><PersonAvatar initials={r.person.initials} color={r.person.color} size={24} />{r.person.name}</span> },
    { key: "inits", header: t("init.col.open"), align: "right", cell: (r) => <span className="text-sm">{r.initiatives}</span> },
    { key: "krs", header: t("init.col.krs"), align: "right", cell: (r) => <span className="text-sm">{r.krs}</span> },
    { key: "left", header: t("init.col.left"), align: "right", sort: (r) => r.hoursLeft, cell: (r) => <b className="text-sm" data-hours-left>{hours(r.hoursLeft)}</b> },
  ];
  const ccols: Column<Cap>[] = [
    { key: "team", header: t("kanban.team"), sort: (r) => r.name, cell: (r) => <span className="text-sm text-fg">{r.name}</span> },
    { key: "bar", header: t("init.col.capacity"), cell: (r) => <span data-capacity={r.tone}><ProgressBar value={r.capacity ? Math.min(100, Math.round((r.planned / r.capacity) * 100)) : 0} status={CAP_BAR[r.tone]} width={240} label={t("init.capacityOf", { planned: Math.round(r.planned), capacity: Math.round(r.capacity) })} /></span> },
    { key: "hours", header: t("init.col.hours"), align: "right", cell: (r) => <span className="text-sm text-fg-2">{t("init.capacityOf", { planned: Math.round(r.planned), capacity: Math.round(r.capacity) })}</span> },
  ];
  const teams = [...new Map(rows.map((r) => [r.unitId, r.unitName])).entries()].map(([value, label]) => ({ value, label }));
  return <>
    <ListBox<InitiativeRow> boxKey="strategy.initiatives" title={t("init.box")} sub={t("init.sub")} rows={rows} rowKey={(r) => r.id} columns={columns} kind="init" pageBar
      action={units.length ? <HeaderAction><Button variant="primary" onClick={() => setAdding(true)}>{t("init.new")}</Button></HeaderAction> : undefined}
      search={{ placeholder: t("init.search"), text: (r) => `${r.title} ${r.unitName} ${r.owner?.name ?? ""}` }}
      filters={[{ key: "team", label: t("kanban.team"), options: teams, test: (r, v) => r.unitId === v }, { key: "status", label: t("init.col.status"), options: INITIATIVE_STATUSES.map((s) => ({ value: s, label: t(`init.status.${s}`) })), test: (r, v) => r.status === v }]} />
    <ListBox<Work> boxKey="strategy.workload" title={t("init.workload")} sub={t("init.workloadSub")} rows={work} rowKey={(r) => r.id} columns={wcols} opens={() => false} bare
      search={{ placeholder: t("init.searchPeople"), text: (r) => r.person.name }} />
    <ListBox<Cap> boxKey="strategy.capacity" title={t("init.capacity")} sub={t("init.capacitySub")} rows={capacity} rowKey={(r) => r.id} columns={ccols} opens={() => false} bare search={{ placeholder: t("init.searchTeams"), text: (r) => r.name }} />
    {adding && <InitiativeForm units={units} onClose={() => setAdding(false)} />}
    <InitiativeDrawer rows={rows} threads={threads} />
  </>;
}

/** New or edit initiative. With `krId`, a new initiative is linked to that key result at once ("Add work › Create new"). */
export function InitiativeForm({ init, units, krId, onClose }: { init?: InitiativeRow; units: { value: string; label: string }[]; krId?: string; onClose: () => void }) {
  const t = useT();
  const { slug, people = [] } = useApp();
  const { run } = useWrite();
  const [v, setV] = useState({ unitId: init?.unitId ?? units[0]?.value ?? "", title: init?.title ?? "", brief: init?.brief ?? "", ownerId: init?.owner?.id ?? "", status: init?.status ?? "not_started",
    plannedHours: String(init?.plannedHours ?? 0), spentHours: String(init?.spentHours ?? 0),
    milestone: init?.milestone ?? "", milestoneDate: init?.milestoneDate ?? "" });
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof v) => (x: string) => { setV({ ...v, [k]: x }); setError(null); };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!v.title.trim()) { setError(t("init.err.title")); return; }
    const input = { ...v, ownerId: v.ownerId || null, milestoneDate: v.milestoneDate || null, status: v.status as InitiativeRow["status"] };
    const r = init ? await run(() => updateInitiative(slug, init.id, input)) : await run(() => createInitiative(slug, v.unitId, input, krId ?? null));
    if (r.ok) onClose(); else setError(r.message);
  };
  const num = (k: keyof typeof v, label: string) => <Field label={label}><TextInput type="number" min={0} value={v[k]} onChange={(e) => set(k)(e.target.value)} /></Field>;
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={t(init ? "init.edit" : "init.new")}>
      <form onSubmit={save} className="flex flex-col gap-4" data-initiative-form>
        {!init && units.length > 1 && <Field label={t("okrEdit.team")}><Select value={v.unitId} onChange={set("unitId")} options={units} /></Field>}
        <Field label={t("okrEdit.title")}><TextInput maxLength={120} value={v.title} onChange={(e) => set("title")(e.target.value)} /></Field>
        <Field label={t("init.brief")}><TextArea rows={3} maxLength={2000} value={v.brief} onChange={(e) => set("brief")(e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label={t("okr.owner")}><Select value={v.ownerId} onChange={set("ownerId")} placeholder={t("common.none")} options={people.map((p) => ({ value: p.id, label: p.name }))} /></Field>
          <Field label={t("init.col.status")}><Select value={v.status} onChange={set("status")} options={INITIATIVE_STATUSES.map((s) => ({ value: s, label: t(`init.status.${s}`) }))} /></Field>
        </div>
        <div className="grid grid-cols-2 gap-4">{num("plannedHours", t("init.planned"))}{num("spentHours", t("init.spent"))}</div>
        <div className="grid grid-cols-2 gap-4">
          <Field label={t("init.milestone")}><TextInput maxLength={120} value={v.milestone} onChange={(e) => set("milestone")(e.target.value)} /></Field>
          <Field label={t("init.milestoneDate")}><TextInput type="date" value={v.milestoneDate} onChange={(e) => set("milestoneDate")(e.target.value)} /></Field>
        </div>
        {error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" onClick={onClose}>{t("common.cancel")}</Button><Button type="submit" variant="primary">{t(init ? "common.save" : "okrEdit.create")}</Button></div>
      </form>
    </Modal>
  );
}

/** The initiative side window (`?open=init:<id>`): brief, status, tasks, hours, milestone, the key results it serves, and its thread. */
export function InitiativeDrawer({ rows, threads }: { rows: InitiativeRow[]; threads: Record<string, ThreadRow[]> }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const { selected, close, open } = useItem();
  const onClose = useCallback(() => close(), [close]);
  const i = selected?.startsWith("init:") ? rows.findIndex((r) => r.id === selected.slice(5)) : -1;
  const r = i >= 0 ? rows[i] : undefined;
  const [modal, setModal] = useState<"edit" | "delete" | null>(null);
  useEffect(() => setModal(null), [r?.id]);
  const step = (j: number) => (rows[j] ? () => open(`init:${rows[j]!.id}`) : undefined);
  return <>
    <DetailDrawer open={!!r} onClose={onClose} item={r ? {
      kicker: `${t("init.kicker")} · ${r.unitName}`, title: r.title, nav: { prev: step(i - 1), next: step(i + 1) },
      actions: r.canManage ? <><Button variant="ghost" onClick={() => setModal("delete")}>{t("common.delete")}</Button><Button onClick={() => setModal("edit")}>{t("connectors.edit")}</Button></> : undefined,
      // F19: Overview · Tasks · Discussion (Updates and History come with later slices).
      tabs: [
        { id: "overview", label: t("init.tab.overview"), content: <div className="flex flex-col gap-6">
          <dl className="m-0 grid grid-cols-2 gap-4 text-sm" data-init-fields>
            {[
              { label: t("okr.owner"), value: r.owner ? <span className="flex items-center gap-2"><PersonAvatar initials={r.owner.initials} color={r.owner.color} size={24} />{r.owner.name}</span> : "—" },
              { label: t("init.col.status"), value: <StatusPill status={INIT_PILL[r.status]} label={t(`init.status.${r.status}`)} /> },
              { label: t("init.col.tasks"), value: <span data-init-counts>{taskSummary(t, r)}</span> },
              { label: t("init.col.hours"), value: t("init.hoursLong", { spent: Math.round(r.spentHours), planned: Math.round(r.plannedHours) }) },
              { label: t("init.col.milestone"), value: r.milestone ? `${r.milestone}${r.milestoneDate ? ` · ${r.milestoneDate}` : ""}` : "—" },
            ].map((f) => <div key={f.label} className="flex flex-col gap-1"><dt className="text-fg-muted">{f.label}</dt><dd className="m-0 text-fg">{f.value}</dd></div>)}
          </dl>
          <ProgressBar value={r.done} status={r.status === "blocked" ? "off_track" : "on_track"} width={240} label={t("init.doneOf", { n: r.done })} />
          {r.brief && <p className="m-0 whitespace-pre-line text-sm text-fg-2" data-brief>{r.brief}</p>}
          <section className="flex flex-col gap-2" data-serves>
            <h3 className="m-0 text-base font-bold text-fg">{t("init.serves")}</h3>
            {r.krs.length ? <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm">{r.krs.map((k) => <li key={k.id}><Link prefetch={false} href={href(slug, `home?tab=team&team=${k.unitId}&open=kr:${k.id}`, null)} className="text-fg underline-offset-2 hover:underline">{k.title}</Link></li>)}</ul> : <p className="m-0 text-sm text-fg-muted">{t("init.noKrs")}</p>}
          </section>
        </div> },
        { id: "tasks", label: `${t("init.tab.tasks")} · ${r.tasks.length}`, content: <TaskList parent={{ initiativeId: r.id }} tasks={r.tasks} canAdd={r.canAddTask} /> },
        { id: "discussion", label: t("init.tab.discussion"), content: <Discussion key={`i-${r.id}`} on="initiative" entityId={r.id} threads={threads[r.id] ?? []} /> },
      ],
    } : null} />
    {r && modal === "edit" && <InitiativeForm init={r} units={[]} onClose={() => setModal(null)} />}
    {r && modal === "delete" && <ConfirmDelete open onOpenChange={(o) => !o && setModal(null)} title={t("init.deleteTitle", { title: r.title })} body={t("init.deleteBody", { n: r.krs.length })}
      onConfirm={async () => { const x = await run(() => deleteInitiative(slug, r.id)); if (x.ok) { setModal(null); close(); } }} />}
  </>;
}
