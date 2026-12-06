"use client";
import { Modal } from "../Modal";
import { Button } from "../Button";
import { Field, Select } from "../Field";
import { PersonAvatar } from "../PersonAvatar";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { saveTask } from "@/lib/db/peopleActions";
import { TASK_STATUSES, type TaskStatus } from "@/lib/domain/enums";

type Person = { name: string; initials: string; color: string };
export type TaskDetail = { id: string; name: string; ownerId: string | null; status: TaskStatus; due: string | null; context?: string };

/** One task: owner, due date, where it belongs, its status; Mark done. Shared by every view that opens a task. */
export function TaskModal({ task, people, onClose }: { task: TaskDetail; people: Record<string, Person>; onClose: () => void }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const p = task.ownerId ? people[task.ownerId] : null;
  const set = (status: TaskStatus) => run(() => saveTask(slug, task.id, { status }));
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={task.name}
      actions={<>{task.status !== "done" && <Button variant="primary" onClick={async () => { const r = await set("done"); if (r.ok) onClose(); }}>{t("task.markDone")}</Button>}<Button onClick={onClose}>{t("common.close")}</Button></>}>
      <dl className="m-0 grid grid-cols-[140px_1fr] gap-y-2 text-[15px]">
        <dt className="text-mut">{t("plan.col.owner")}</dt><dd className="m-0 flex items-center gap-2">{p ? <><PersonAvatar initials={p.initials} color={p.color} size={22} />{p.name}</> : "—"}</dd>
        <dt className="text-mut">{t("plan.f.due")}</dt><dd className="m-0">{task.due ? new Date(task.due).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—"}</dd>
        {task.context && <><dt className="text-mut">{t("entity.initiative")}</dt><dd className="m-0">{task.context}</dd></>}
      </dl>
      <Field label={t("plan.col.status")}><Select options={TASK_STATUSES.map((s) => ({ value: s, label: t(`taskStatus.${s}`) }))} value={task.status} onChange={(v) => set(v as TaskStatus)} /></Field>
    </Modal>
  );
}
