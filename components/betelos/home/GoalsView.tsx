"use client";
import { useMemo, useState } from "react";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { ViewSwitch } from "../ViewSwitch";
import { DataTable, type Column } from "../DataTable";
import { KanbanBoard } from "../KanbanBoard";
import { StatusPill } from "../StatusPill";
import { ProgressBar } from "../ProgressBar";
import { PersonAvatar } from "../PersonAvatar";
import { IconButton } from "../IconButton";
import { Button } from "../Button";
import { Modal, ConfirmDelete } from "../Modal";
import { Field, Select, TextInput, type Option } from "../Field";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { saveGoal, deleteGoal } from "@/lib/db/peopleActions";
import { GOAL_KINDS, STATUSES, type Status, type GoalKind } from "@/lib/domain/enums";

export type GoalRow = { id: string; personId: string; name: string; kind: GoalKind; keyResultId: string | null; due: string | null; metric: { label: string; unit: string; base: number; current: number; target: number }; progress: number; status: Status; kr: string | null };
type People = Record<string, { name: string; initials: string; color: string; title: string }>;

/** Goals (mine, List/Kanban) and a separate full-width Team goals box (one group per person). */
export function GoalsView({ mine, team, krOptions, people, me }: { mine: GoalRow[]; team: GoalRow[]; krOptions: Option[]; people: People; me: string }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [view, setView] = useState("list");
  const [edit, setEdit] = useState<Record<string, string> | null>(null);
  const [del, setDel] = useState<GoalRow | null>(null);
  const teamIds = [me, ...new Set(team.map((g) => g.personId))];
  const fmt = (g: GoalRow, n: number) => `${n}${g.metric.unit === "%" ? " %" : g.metric.unit ? ` ${g.metric.unit}` : ""}`;
  const open = (g?: GoalRow, personId = me) => setEdit(g ? { id: g.id, personId: g.personId, name: g.name, kind: g.kind, keyResultId: g.keyResultId ?? "", due: g.due ?? "", label: g.metric.label, unit: g.metric.unit, base: String(g.metric.base), current: String(g.metric.current), target: String(g.metric.target) }
    : { id: "", personId, name: "", kind: "performance", keyResultId: "", due: "", label: "", unit: "", base: "0", current: "0", target: "100" });
  const cols = (withPerson: boolean): Column<GoalRow>[] => [
    { key: "n", header: t("goals.goal"), sort: (g) => g.name, cell: (g) => <span className="flex flex-col"><b className="font-semibold">{g.name}</b><span className="text-[13px] text-mut">{g.metric.label} · {fmt(g, g.metric.current)} / {fmt(g, g.metric.target)}</span></span> },
    ...(withPerson ? [] : [{ key: "k", header: t("goals.kind"), cell: (g: GoalRow) => t(`goalKind.${g.kind}`) }]),
    { key: "kr", header: t("goals.linked"), cell: (g) => g.kr ?? <span className="text-mut">—</span> },
    { key: "d", header: t("plan.f.due"), sort: (g) => g.due ?? "", cell: (g) => g.due ?? "—" },
    { key: "p", header: t("plan.col.progress"), sort: (g) => g.progress, cell: (g) => <span className="flex items-center gap-2"><ProgressBar value={g.progress} status={g.status} width={90} /><b className="text-navy">{g.progress} %</b></span> },
    { key: "s", header: t("plan.col.status"), cell: (g) => <StatusPill status={g.status} dot label={t(`status.${g.status}`)} /> },
    { key: "x", header: "", width: "80px", cell: (g) => <span className="flex"><IconButton icon="pencil" label={`${t("common.edit")} ${g.name}`} onClick={() => open(g)} /><IconButton icon="trash" danger label={`${t("common.delete")} ${g.name}`} onClick={() => setDel(g)} /></span> },
  ];
  const filters = [
    { key: "kind", label: t("goals.kind"), options: GOAL_KINDS.map((k) => ({ value: k, label: t(`goalKind.${k}`) })) },
    { key: "status", label: t("plan.f.status"), options: STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) })) },
    { key: "linked", label: t("goals.linked"), options: [{ value: "yes", label: t("common.yes") }, { value: "no", label: t("common.no") }] },
  ];
  const useList = (rows: GoalRow[]) => {
    const [q, setQ] = useState("");
    const [f, setF] = useState<FilterValues>({});
    const out = useMemo(() => rows.filter((g) => (!q || `${g.name} ${people[g.personId]?.name ?? ""}`.toLowerCase().includes(q.toLowerCase())) && (!f.kind || g.kind === f.kind) && (!f.status || g.status === f.status) && (!f.linked || (f.linked === "yes") === !!g.keyResultId)), [rows, q, f]);
    return { q, setQ, f, setF, out };
  };
  const a = useList(mine), b = useList(team);

  return (
    <>
      <ContentBox boxKey="goals-mine" title={t("goals.box")} sub={t("goals.stats", { n: mine.length, on: mine.filter((g) => g.status === "on_track" || g.status === "completed").length, avg: mine.length ? Math.round(mine.reduce((s, g) => s + g.progress, 0) / mine.length) : 0 })}
        actions={<ViewSwitch label={t("goals.box")} options={[{ value: "list", label: t("inbox.list") }, { value: "kanban", label: t("plan.view.kanban") }]} value={view} onChange={setView} />}
        bar={<FilterBar filterSetId="goals-mine" placeholder={t("goals.search")} q={a.q} onQ={a.setQ} filters={filters} values={a.f} onValues={a.setF} count={t("plan.items", { n: a.out.length })} action={<Button variant="primary" onClick={() => open()}>{t("goals.add")}</Button>} />}>
        {view === "list" && <DataTable label={t("goals.box")} rows={a.out} rowKey={(g) => g.id} columns={cols(false)} />}
        {view === "kanban" && <KanbanBoard label={t("goals.box")} cards={a.out} cardKey={(g) => g.id} column={(g) => g.status} columns={STATUSES.map((s) => ({ value: s, label: t(`status.${s}`), tone: { on_track: "on", at_risk: "risk", off_track: "off", completed: "done", not_started: "ns" }[s] }))}
          renderCard={(g) => <div className="flex flex-col gap-1.5"><b className="text-[14.5px] font-semibold">{g.name}</b><span className="text-[13px] text-mut">{g.metric.label}</span><b className="text-[13px] text-navy">{g.progress} %</b></div>} />}
      </ContentBox>

      {team.length > 0 && (
        <ContentBox boxKey="goals-team" title={t("goals.team")} sub={t("goals.teamSub", { n: new Set(team.map((g) => g.personId)).size })}
          bar={<FilterBar filterSetId="goals-team" placeholder={t("goals.searchTeam")} q={b.q} onQ={b.setQ} filters={filters} values={b.f} onValues={b.setF} count={t("plan.items", { n: b.out.length })} />}>
          <DataTable label={t("goals.team")} rows={b.out} rowKey={(g) => g.id}
            groupPill={(g) => <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-sel px-2 py-0.5 text-[12.5px] font-semibold text-navy"><PersonAvatar initials={people[g.personId]?.initials ?? ""} color={people[g.personId]?.color ?? ""} size={18} />{people[g.personId]?.name}</span>}
            columns={cols(true)} />
        </ContentBox>
      )}

      {edit && (
        <Modal open onOpenChange={(o) => !o && setEdit(null)} title={t(edit.id ? "goals.edit" : "goals.addTitle")}
          actions={<><Button onClick={() => setEdit(null)}>{t("common.cancel")}</Button><Button variant="primary" onClick={async () => {
            const r = await run(() => saveGoal(slug, edit.id || null, { personId: edit.personId!, name: edit.name!, kind: edit.kind as GoalKind, keyResultId: edit.keyResultId || null, due: edit.due || null, label: edit.label, unit: edit.unit, base: edit.base, current: edit.current, target: edit.target }));
            if (r.ok) setEdit(null);
          }}>{t("common.save")}</Button></>}>
          <Field label={t("plan.f.name")}><TextInput autoFocus value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label={t("goals.person")}><Select options={teamIds.map((id) => ({ value: id, label: people[id]?.name ?? "" }))} value={edit.personId!} onChange={(v) => setEdit({ ...edit, personId: v })} /></Field>
            <Field label={t("goals.kind")}><Select options={GOAL_KINDS.map((k) => ({ value: k, label: t(`goalKind.${k}`) }))} value={edit.kind!} onChange={(v) => setEdit({ ...edit, kind: v })} /></Field>
            <Field label={t("goals.krPicker")}><Select options={krOptions} placeholder={t("common.none")} value={edit.keyResultId!} onChange={(v) => setEdit({ ...edit, keyResultId: v })} /></Field>
            <Field label={t("plan.f.due")}><TextInput type="date" value={edit.due} onChange={(e) => setEdit({ ...edit, due: e.target.value })} /></Field>
            <Field label={t("goals.metric")}><TextInput value={edit.label} onChange={(e) => setEdit({ ...edit, label: e.target.value })} /></Field>
            <Field label={t("plan.f.unit")}><TextInput value={edit.unit} onChange={(e) => setEdit({ ...edit, unit: e.target.value })} /></Field>
            <Field label={t("plan.f.baseline")}><TextInput type="number" value={edit.base} onChange={(e) => setEdit({ ...edit, base: e.target.value })} /></Field>
            <Field label={t("plan.f.current")}><TextInput type="number" value={edit.current} onChange={(e) => setEdit({ ...edit, current: e.target.value })} /></Field>
            <Field label={t("plan.f.target")}><TextInput type="number" value={edit.target} onChange={(e) => setEdit({ ...edit, target: e.target.value })} /></Field>
          </div>
        </Modal>
      )}
      {del && <ConfirmDelete open onOpenChange={(o) => !o && setDel(null)} title={t("plan.deleteTitle", { name: del.name })} body={t("plan.deleteBody", { name: del.name })} onConfirm={() => run(() => deleteGoal(slug, del.id))} />}
    </>
  );
}
