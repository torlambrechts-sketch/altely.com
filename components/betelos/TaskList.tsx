"use client";
// Tasks (F19, w-side-initiative-tasks): quick add, tasks grouped Blocked · Doing · To do · Done, tick to complete,
// change status (Blocked asks why), delete with a confirm. Used in the initiative side window and the key result Work tab.
import { useEffect, useState } from "react";
import { useApp, useT } from "./Strings";
import { useWrite } from "./useWrite";
import { Select, TextInput, Field } from "./Field";
import { Modal, ConfirmDelete } from "./Modal";
import { Button } from "./Button";
import { IconButton } from "./IconButton";
import { Icon } from "./Icon";
import { PersonAvatar } from "./PersonAvatar";
import { StatusPill } from "./StatusPill";
import { cn } from "./cn";
import { addTask, setTaskStatus, deleteTask, joinTask } from "@/lib/db/taskActions";
import { TASK_GROUPS, TASK_STATUSES, type TaskStatus } from "@/lib/domain/tasks";
import type { TaskRow } from "@/lib/db/tasks";

export const TASK_PILL = { todo: "not_started", doing: "on_track", blocked: "off_track", done: "completed" } as const;

export function TaskList({ parent, tasks, canAdd }: { parent: { initiativeId?: string; keyResultId?: string }; tasks: TaskRow[]; canAdd: boolean }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [blocking, setBlocking] = useState<TaskRow | null>(null);
  const [removing, setRemoving] = useState<TaskRow | null>(null);
  // A ticked task moves at once; the server's answer replaces it (or the tick is undone on an error).
  const [opt, setOpt] = useState<Record<string, TaskStatus>>({});
  useEffect(() => setOpt({}), [tasks]);
  const rows = tasks.map((x) => (opt[x.id] ? { ...x, status: opt[x.id]! } : x));
  const add = async () => {
    if (!title.trim()) return;
    const r = await run(() => addTask(slug, { initiativeId: parent.initiativeId ?? null, keyResultId: parent.keyResultId ?? null }, { title }));
    if (r.ok) { setTitle(""); setError(null); } else setError(r.message);
  };
  const status = async (x: TaskRow, s: TaskStatus) => {
    if (s === "blocked") { setBlocking(x); return; }
    setOpt((o) => ({ ...o, [x.id]: s }));
    const r = await run(() => setTaskStatus(slug, x.id, s));
    if (!r.ok) { setError(r.message); setOpt((o) => { const n = { ...o }; delete n[x.id]; return n; }); }
  };
  return (
    <section className="flex flex-col gap-4" data-task-list>
      {canAdd && (
        <div className="flex flex-col gap-1" data-task-add>
          <TextInput aria-label={t("task.add")} placeholder={t("task.addHint")} maxLength={200} value={title}
            onChange={(e) => { setTitle(e.target.value); setError(null); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void add(); } }} />
          <span className="text-xs text-fg-muted">{t("task.addNote")}</span>
        </div>
      )}
      {error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>}
      {!rows.length ? <p className="m-0 text-sm text-fg-muted" data-no-tasks>{t("task.none")}</p>
        : TASK_GROUPS.map((g) => <Group key={g} status={g} rows={rows.filter((x) => x.status === g)} onStatus={status} onDelete={setRemoving} />)}
      {blocking && <BlockedReason task={blocking} onDone={() => setBlocking(null)} />}
      {removing && <ConfirmDelete open onOpenChange={(o) => !o && setRemoving(null)} title={t("task.deleteTitle", { title: removing.title })} body={t("task.deleteBody")}
        onConfirm={async () => { const r = await run(() => deleteTask(slug, removing.id)); if (r.ok) setRemoving(null); }} />}
    </section>
  );
}

function Group({ status, rows, onStatus, onDelete }: { status: TaskStatus; rows: TaskRow[]; onStatus: (x: TaskRow, s: TaskStatus) => void; onDelete: (x: TaskRow) => void }) {
  const t = useT();
  const [open, setOpen] = useState(status !== "done");
  if (!rows.length) return null;
  return (
    <div className="flex flex-col gap-2" data-task-group={status}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex items-center gap-2 self-start rounded-control text-xs font-extrabold uppercase tracking-caps text-fg-muted">
        <Icon name={open ? "chevron-down" : "chevron-right"} size={16} />{t("task.group", { status: t(`task.status.${status}`), n: rows.length })}
      </button>
      {open && <ul className="m-0 flex list-none flex-col divide-y divide-line-subtle p-0">{rows.map((x) => <Row key={x.id} x={x} onStatus={onStatus} onDelete={onDelete} />)}</ul>}
    </div>
  );
}

function Row({ x, onStatus, onDelete }: { x: TaskRow; onStatus: (x: TaskRow, s: TaskStatus) => void; onDelete: (x: TaskRow) => void }) {
  const t = useT();
  const done = x.status === "done";
  return (
    <li className="flex items-start gap-3 py-2" data-task={x.title}>
      <input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-accent" checked={done} disabled={!x.canEdit} aria-label={t("task.tick", { title: x.title })}
        onChange={() => onStatus(x, done ? "todo" : "done")} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className={cn("text-sm text-fg", done && "text-fg-muted line-through")}>{x.title}</span>
        {x.status === "blocked" && x.blockedReason && <span className="text-sm text-danger-fg" data-blocked-reason>{t("task.blockedBy", { reason: x.blockedReason })}</span>}
        {x.collaborators.length > 0 && <span className="text-xs text-fg-muted" data-task-with>{t("task.with", { names: x.collaborators.join(", ") })}</span>}
      </div>
      {x.canJoin && <JoinButton x={x} />}
      {x.owner && <span title={x.owner.name} data-task-owner><PersonAvatar initials={x.owner.initials} color={x.owner.color} size={24} /></span>}
      <span className={cn("w-20 shrink-0 text-sm", x.overdue ? "font-semibold text-danger-fg" : "text-fg-muted")} data-due>{x.dueLabel}</span>
      {x.canEdit
        ? <Select width="sm" aria-label={t("task.statusOf", { title: x.title })} value={x.status} onChange={(v) => onStatus(x, v as TaskStatus)} options={TASK_STATUSES.map((s) => ({ value: s, label: t(`task.status.${s}`) }))} />
        : <StatusPill status={TASK_PILL[x.status]} label={t(`task.status.${x.status}`)} />}
      {x.canEdit && <IconButton icon="trash" label={t("task.delete", { title: x.title })} onClick={() => onDelete(x)} />}
    </li>
  );
}

/** Blocked asks why (slice 62 adds "Who can unblock this?" and the help request). */
export function BlockedReason({ task, onDone }: { task: TaskRow; onDone: () => void }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await run(() => setTaskStatus(slug, task.id, "blocked", reason));
    if (r.ok) onDone(); else setError(r.message);
  };
  return (
    <Modal open onOpenChange={(o) => !o && onDone()} title={t("task.blockedTitle", { title: task.title })}>
      <form onSubmit={save} className="flex flex-col gap-4" data-blocked-form>
        <Field label={t("task.blockedWhy")}><TextInput maxLength={300} value={reason} onChange={(e) => { setReason(e.target.value); setError(null); }} /></Field>
        {error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" onClick={onDone}>{t("common.cancel")}</Button><Button type="submit" variant="primary">{t("task.markBlocked")}</Button></div>
      </form>
    </Modal>
  );
}

/** F19 Work together: join a task as a collaborator, or leave it; the toast offers Undo. */
function JoinButton({ x }: { x: TaskRow }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  return <Button size="sm" onClick={() => void run(() => joinTask(slug, x.id, !x.joined))}>{t(x.joined ? "task.leave" : "task.join")}</Button>;
}
