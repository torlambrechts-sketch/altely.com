"use client";
import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { ViewSwitch } from "../ViewSwitch";
import { DataTable, type Column } from "../DataTable";
import { KanbanBoard } from "../KanbanBoard";
import { ProgressBar } from "../ProgressBar";
import { PersonAvatar } from "../PersonAvatar";
import { IconButton } from "../IconButton";
import { Button } from "../Button";
import { CreateMenu } from "../CreateMenu";
import { Modal, ConfirmDelete } from "../Modal";
import { Field, Select, TextInput } from "../Field";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { saveGoal, deleteGoal } from "@/lib/db/peopleActions";
import { GOAL_KINDS, type Status, type GoalKind } from "@/lib/domain/enums";
import type { GoalsVM } from "@/lib/db/people";

type Goal = GoalsVM["goals"][number];
const ST: Status[] = ["on_track", "at_risk", "off_track", "completed"];
const tk = (s: Status) => ({ on_track: "on", at_risk: "risk", off_track: "off", completed: "done", not_started: "ns" } as const)[s];
const date = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "—");

/** Goal kind chip (prototype GKP colours). */
const KindChip = ({ kind, label }: { kind: GoalKind; label: string }) => <span className="inline-flex shrink-0 rounded-md px-2 py-0.5 text-[11.5px] font-extrabold uppercase tracking-[.1em]" style={{ background: `var(--gk-${kind}-bg)`, color: `var(--gk-${kind}-tx)` }}>{label}</span>;

/** Individual goals (prototype vGoals + teamGoals): the chosen person's goals (List/Kanban) and their direct reports' goals. */
export function GoalsView({ vm, person }: { vm: GoalsVM; person: string }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [view, setView] = useState("list");
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({ p: person });
  const [tq, setTq] = useState("");
  const [tf, setTf] = useState<FilterValues>({});
  const [edit, setEdit] = useState<Record<string, string> | null>(null);
  const [del, setDel] = useState<Goal | null>(null);
  const setPerson = (p: string) => { const s = new URLSearchParams(params); s.set("p", p); router.replace(`${path}?${s}`, { scroll: false }); setF({ ...f, p }); };
  const keep = (g: Goal, ff: FilterValues, qq: string) => (!ff.kind || g.kind === ff.kind) && (!ff.status || g.status === ff.status) && (!ff.linked || (ff.linked === "yes") === !!g.keyResultId)
    && (!qq || `${g.name} ${g.kind} ${g.kr ?? ""} ${vm.people[g.personId]?.name ?? ""}`.toLowerCase().includes(qq.toLowerCase()));
  const mine = useMemo(() => vm.goals.filter((g) => g.personId === person && keep(g, f, q)), [vm.goals, person, f, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const reports = Object.keys(vm.people).filter((id) => vm.reportsTo[id] === person);
  const open = (g?: Goal, personId = person) => setEdit(g ? { id: g.id, personId: g.personId, name: g.name, kind: g.kind, keyResultId: g.keyResultId ?? "", due: g.due ?? "", label: g.metric.label, unit: g.metric.unit, base: String(g.metric.base), current: String(g.metric.current), target: String(g.metric.target) }
    : { id: "", personId, name: "", kind: "performance", keyResultId: "", due: "", label: "", unit: "", base: "0", current: "0", target: "100" });

  const statusCell = (g: Goal) => <span className="flex flex-col"><b className="text-[13.5px]" style={{ color: `var(--st-${tk(g.status)}-tx)` }}>{t(`status.${g.status}`)}</b><span className="text-[11.5px] text-mut">{t("goals.fromProgress")}</span></span>;
  const smartCell = (g: Goal) => { const ok = g.smart.passed === g.smart.total; return <span data-smart={g.name} className="rounded-md px-1.5 py-0.5 text-[12.5px] font-bold" style={{ background: `var(--st-${ok ? "on" : "risk"}-bg)`, color: `var(--st-${ok ? "on" : "risk"}-tx)` }}>{g.smart.passed}/{g.smart.total}</span>; };
  const progressCell = (g: Goal) => <span className="flex items-center gap-2"><ProgressBar value={g.progress} status={g.status} width={130} label={g.name} /><b className="text-[13px] text-ink">{g.progress}%</b></span>;
  const actions = (g: Goal) => <span className="flex"><IconButton icon="pencil" label={`${t("common.edit")} ${g.name}`} onClick={() => open(g)} /><IconButton icon="trash" danger label={`${t("common.delete")} ${g.name}`} onClick={() => setDel(g)} /></span>;
  const cols: Column<Goal>[] = [
    { key: "n", header: t("goals.goal"), sort: (g) => g.name, cell: (g) => <span className="flex items-center gap-3"><KindChip kind={g.kind} label={t(`goalKind.${g.kind}`)} /><b className="font-semibold">{g.name}</b></span> },
    { key: "s", header: t("plan.col.status"), cell: statusCell },
    { key: "p", header: t("plan.col.progress"), sort: (g) => g.progress, cell: progressCell },
    { key: "d", header: t("goals.deadline"), sort: (g) => g.due ?? "", cell: (g) => date(g.due) },
    { key: "q", header: t("goals.smart"), cell: smartCell },
    { key: "k", header: t("goals.linkedTo"), cell: (g) => g.kr ?? <span className="text-mut">{t("goals.notLinked")}</span> },
    { key: "x", header: "", width: "80px", cell: actions },
  ];
  const filters = [
    { key: "kind", label: t("goals.kind"), options: GOAL_KINDS.map((k) => ({ value: k, label: t(`goalKind.${k}`) })) },
    { key: "status", label: t("plan.f.status"), options: ST.map((s) => ({ value: s, label: t(`status.${s}`) })) },
  ];

  // Team goals: one row per direct report (summary), then their goals (prototype teamGoals).
  type TeamRow = { kind: "person"; id: string } | { kind: "goal"; id: string; g: Goal };
  const teamRows: TeamRow[] = reports.flatMap((pid) => {
    const all = vm.goals.filter((g) => g.personId === pid);
    const list = all.filter((g) => keep(g, tf, tq));
    const nameHit = !!tq && (vm.people[pid]?.name ?? "").toLowerCase().includes(tq.toLowerCase());
    if ((tq || tf.kind || tf.status) && !list.length && !nameHit) return [];
    return [{ kind: "person" as const, id: pid }, ...(nameHit && !list.length ? all : list).map((g) => ({ kind: "goal" as const, id: g.id, g }))];
  });
  const teamGoalCount = teamRows.filter((r) => r.kind === "goal").length;
  const sum = (pid: string) => {
    const all = vm.goals.filter((g) => g.personId === pid);
    return { all, avg: all.length ? Math.round(all.reduce((a, g) => a + g.progress, 0) / all.length) : 0, risk: all.filter((g) => g.status === "at_risk" || g.status === "off_track").length, ok: all.filter((g) => g.smart.passed === g.smart.total).length };
  };
  const teamCols: Column<TeamRow>[] = [
    { key: "n", header: t("goals.personAndGoals"), cell: (r) => {
      if (r.kind === "goal") return <span className="flex items-center gap-3 pl-9"><KindChip kind={r.g.kind} label={t(`goalKind.${r.g.kind}`)} /><span>{r.g.name}</span></span>;
      const p = vm.people[r.id]!;
      return <button type="button" data-person={p.name} onClick={() => setPerson(r.id)} className="flex items-center gap-2.5 text-left"><PersonAvatar initials={p.initials} color={p.color} size={24} /><b className="font-semibold">{p.name}</b><span className="text-[13px] text-mut">{p.title}</span></button>;
    } },
    { key: "s", header: t("plan.col.status"), cell: (r) => {
      if (r.kind === "goal") return statusCell(r.g);
      const s = sum(r.id);
      return s.all.length ? <span>{t(s.all.length === 1 ? "goals.oneGoal" : "goals.nGoals", { n: s.all.length })}{s.risk ? <b style={{ color: "var(--st-risk-tx)" }}> · {t("goals.atRiskN", { n: s.risk })}</b> : null}</span> : <span className="text-mut">{t("goals.noGoals")}</span>;
    } },
    { key: "p", header: t("plan.col.progress"), cell: (r) => (r.kind === "goal" ? progressCell(r.g) : sum(r.id).all.length ? <span className="flex items-center gap-2"><ProgressBar value={sum(r.id).avg} status="completed" width={60} label={vm.people[r.id]!.name} /><b className="text-[13px]">{sum(r.id).avg}%</b></span> : null) },
    { key: "d", header: t("goals.deadline"), cell: (r) => (r.kind === "goal" ? date(r.g.due) : null) },
    { key: "q", header: t("goals.smart"), cell: (r) => (r.kind === "goal" ? smartCell(r.g) : sum(r.id).all.length ? t("goals.okOf", { n: sum(r.id).ok, of: sum(r.id).all.length }) : null) },
    { key: "k", header: t("goals.linkedTo"), cell: (r) => (r.kind === "goal" ? r.g.kr ?? <span className="text-mut">{t("goals.notLinked")}</span> : sum(r.id).all.length ? null : <Button onClick={() => router.push(`/${slug}/templates?type=goal`)}>{t("goals.suggest")}</Button>) },
  ];

  return (
    <>
      <ContentBox boxKey="goals-mine" title={t("goals.box")} sub={t(`goals.view.${view}`)}
        actions={<ViewSwitch label={t("goals.box")} options={[{ value: "list", label: t("goals.view.list") }, { value: "kanban", label: t("goals.view.kanban") }]} value={view} onChange={setView} />}
        bar={<FilterBar filterSetId="goals-mine" placeholder={t("goals.search")} q={q} onQ={setQ} filters={[...filters, { key: "linked", label: t("goals.linkedPlan"), options: [{ value: "yes", label: t("goals.linked") }, { value: "no", label: t("goals.notLinked") }] }]} values={f}
          onValues={(v) => { if (v.p && v.p !== person) setPerson(v.p); else setF(v); }}
          inline={[{ key: "p", label: t("goals.person"), options: Object.entries(vm.people).map(([id, p]) => ({ value: id, label: p.goals ? `${p.name} · ${p.goals}` : p.name })) }]}
          count={t("goals.count", { n: mine.length })}
          action={<CreateMenu label={t("goals.add")} menuLabel={t("goals.addMenu")} items={[{ label: t("goals.addBlank"), onSelect: () => open() }, { label: t("goals.fromTemplate"), onSelect: () => router.push(`/${slug}/templates?type=goal`) }]} />} />}>
        {mine.length === 0 ? (
          <div className="flex flex-col items-start gap-2 py-6"><b className="text-ink">{t("goals.emptyFor", { name: vm.people[person]?.name ?? "" })}</b><span className="text-t2">{t("goals.emptyHint")}</span><span className="flex gap-2"><Button variant="primary" onClick={() => router.push(`/${slug}/templates?type=goal`)}>{t("goals.browse")}</Button><Button onClick={() => open()}>{t("goals.addBlank")}</Button></span></div>
        ) : view === "list" ? <DataTable label={t("goals.box")} rows={mine} rowKey={(g) => g.id} itemKey={(g) => `goal:${g.id}`} columns={cols} />
          : <KanbanBoard label={t("goals.box")} cards={mine} cardKey={(g) => g.id} itemKey={(g) => `goal:${g.id}`} column={(g) => g.status} columns={ST.map((s) => ({ value: s, label: t(`status.${s}`), tone: tk(s) }))}
            renderCard={(g) => <div className="flex flex-col gap-1.5"><KindChip kind={g.kind} label={t(`goalKind.${g.kind}`)} /><b className="text-[14.5px] font-semibold">{g.name}</b>{progressCell(g)}<span className="flex justify-between text-[12.5px] text-mut"><span>{date(g.due)}</span>{smartCell(g)}</span></div>} />}
      </ContentBox>

      {reports.length > 0 && (
        <ContentBox boxKey="goals-team" title={t("goals.team")} sub={t("goals.teamSub", { name: vm.people[person]?.name ?? "" })}
          bar={<FilterBar filterSetId="goals-team" placeholder={t("goals.searchTeam")} q={tq} onQ={setTq} filters={filters} values={tf} onValues={setTf} count={t("goals.teamCount", { p: reports.length, n: teamGoalCount })} />}>
          <DataTable label={t("goals.team")} rows={teamRows} rowKey={(r) => r.id} itemKey={(r) => (r.kind === "goal" ? `goal:${r.id}` : null)} columns={teamCols} />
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
            <Field label={t("goals.person")}><Select options={[person, ...reports].map((id) => ({ value: id, label: vm.people[id]?.name ?? "" }))} value={edit.personId!} onChange={(v) => setEdit({ ...edit, personId: v })} /></Field>
            <Field label={t("goals.kind")}><Select options={GOAL_KINDS.map((k) => ({ value: k, label: t(`goalKind.${k}`) }))} value={edit.kind!} onChange={(v) => setEdit({ ...edit, kind: v })} /></Field>
            <Field label={t("goals.krPicker")}><Select options={vm.krOptions} placeholder={t("common.none")} value={edit.keyResultId!} onChange={(v) => setEdit({ ...edit, keyResultId: v })} /></Field>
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
