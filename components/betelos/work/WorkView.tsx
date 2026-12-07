"use client";
import { useMemo, useState } from "react";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { ViewSwitch } from "../ViewSwitch";
import { DataTable } from "../DataTable";
import { KanbanBoard } from "../KanbanBoard";
import { PersonAvatar } from "../PersonAvatar";
import { Button } from "../Button";
import { IconButton } from "../IconButton";
import { ConfirmDelete } from "../Modal";
import { Select } from "../Field";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { saveTask, deleteTask } from "@/lib/db/peopleActions";
import { NewTaskModal } from "./NewTaskModal";
import { TASK_STATUSES, PRIORITIES, type Status, type TaskStatus } from "@/lib/domain/enums";

type People = Record<string, { name: string; initials: string; color: string }>;
export type WorkVM = {
  workspaces: { id: string; name: string; ownerId: string | null; status: Status; start: string | null; end: string | null; purpose: string; tasks: number; progress: number }[];
  sprints: { id: string; name: string; team: string; workspace: string; status: string; start: string | null; end: string | null; goal: string; tasks: number; progress: number }[];
  tasks: { id: string; name: string; ownerId: string | null; status: TaskStatus; priority: string | null; due: string | null; workspaceId: string | null; sprintId: string | null }[];
  people: People;
};
const TONE: Record<TaskStatus, string> = { to_do: "ns", in_progress: "on", in_review: "risk", blocked: "off", done: "done" };
const who = (people: People, id: string | null) => { const p = id ? people[id] : null; return p ? <span className="flex items-center gap-2"><PersonAvatar initials={p.initials} color={p.color} size={22} />{p.name}</span> : "—"; };

/** Work › Tasks: Board or List, one task UI for workspaces and sprints. */
export function TasksView({ d }: { d: WorkVM }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [view, setView] = useState("board");
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({});
  const [edit, setEdit] = useState<Record<string, string> | null>(null);
  const [del, setDel] = useState<{ id: string; name: string } | null>(null);
  const list = useMemo(() => d.tasks.filter((x) => (!q || x.name.toLowerCase().includes(q.toLowerCase())) && (!f.owner || x.ownerId === f.owner) && (!f.workspace || x.workspaceId === f.workspace) && (!f.sprint || x.sprintId === f.sprint) && (!f.priority || x.priority === f.priority)), [d.tasks, q, f]);
  const ws = Object.fromEntries(d.workspaces.map((w) => [w.id, w.name]));
  const sp = Object.fromEntries(d.sprints.map((s) => [s.id, s.name]));
  return (
    <ContentBox boxKey="work-tasks" title={t("work.tasks")} sub={t("plan.items", { n: list.length })}
      actions={<ViewSwitch label={t("work.tasks")} options={[{ value: "board", label: t("inbox.board") }, { value: "list", label: t("inbox.list") }]} value={view} onChange={setView} />}
      bar={<FilterBar filterSetId="work-tasks" placeholder={t("work.search")} q={q} onQ={setQ} values={f} onValues={setF} count={t("plan.items", { n: list.length })}
        filters={[
          { key: "owner", label: t("plan.f.owner"), options: Object.entries(d.people).map(([value, p]) => ({ value, label: p.name })) },
          { key: "workspace", label: t("work.workspace"), options: d.workspaces.map((w) => ({ value: w.id, label: w.name })) },
          { key: "sprint", label: t("work.sprint"), options: d.sprints.map((s) => ({ value: s.id, label: s.name })) },
          { key: "priority", label: t("work.priority"), options: PRIORITIES.map((p) => ({ value: p, label: t(`priority.${p}`) })) },
        ]}
        action={<Button variant="primary" onClick={() => setEdit({ id: "", name: "", ownerId: "", workspaceId: d.workspaces[0]?.id ?? "", sprintId: "", status: "to_do", priority: "medium", due: "" })}>{t("work.addTask")}</Button>} />}>
      {view === "board" && <KanbanBoard label={t("work.tasks")} cards={list} cardKey={(x) => x.id} column={(x) => x.status} columns={TASK_STATUSES.map((s) => ({ value: s, label: t(`taskStatus.${s}`), tone: TONE[s] }))}
        onMove={(x, to) => run(() => saveTask(slug, x.id, { status: to as TaskStatus }))}
        renderCard={(x) => <div data-task={x.name} className="flex flex-col gap-1.5 text-[14px]"><b className="font-semibold">{x.name}</b><span className="text-[12.5px] text-mut">{x.workspaceId ? ws[x.workspaceId] : ""}{x.priority ? ` · ${t(`priority.${x.priority}`)}` : ""}</span><span className="flex items-center justify-between text-[13px]">{who(d.people, x.ownerId)}<span className="text-mut">{x.due ?? ""}</span></span></div>} />}
      {view === "list" && <DataTable label={t("work.tasks")} rows={list} rowKey={(x) => x.id} columns={[
        { key: "n", header: t("work.task"), sort: (x) => x.name, cell: (x) => <span className="flex flex-col"><b className="font-semibold">{x.name}</b><span className="text-[13px] text-mut">{x.sprintId ? sp[x.sprintId] : x.workspaceId ? ws[x.workspaceId] : ""}</span></span> },
        { key: "o", header: t("plan.f.owner"), cell: (x) => who(d.people, x.ownerId) },
        { key: "p", header: t("work.priority"), cell: (x) => (x.priority ? t(`priority.${x.priority}`) : "—") },
        { key: "d", header: t("plan.f.due"), sort: (x) => x.due ?? "", cell: (x) => x.due ?? "—" },
        { key: "s", header: t("plan.col.status"), sort: (x) => x.status, cell: (x) => <Select aria-label={`${t("plan.col.status")}: ${x.name}`} className="w-[150px]" options={TASK_STATUSES.map((s) => ({ value: s, label: t(`taskStatus.${s}`) }))} value={x.status} onChange={(v) => run(() => saveTask(slug, x.id, { status: v as TaskStatus }))} /> },
        { key: "x", header: "", width: "48px", cell: (x) => <IconButton icon="trash" danger label={`${t("common.delete")} ${x.name}`} onClick={() => setDel(x)} /> },
      ]} />}
      {edit && <NewTaskModal initial={edit} onClose={() => setEdit(null)} people={d.people} workspaces={d.workspaces} sprints={d.sprints} />}
      {del && <ConfirmDelete open onOpenChange={(o) => !o && setDel(null)} title={t("plan.deleteTitle", { name: del.name })} body={t("plan.deleteBody", { name: del.name })} onConfirm={() => run(() => deleteTask(slug, del.id))} />}
    </ContentBox>
  );
}
