"use client";
import { useState } from "react";
import { Button } from "../Button";
import { Modal } from "../Modal";
import { Field, Select, TextInput } from "../Field";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { saveTask } from "@/lib/db/peopleActions";
import { PRIORITIES, type TaskStatus } from "@/lib/domain/enums";

/** The one "new task" form (Work › Tasks, My work): name, owner, workspace, sprint, priority, due. */
export function NewTaskModal({ initial, onClose, people, workspaces, sprints }: {
  initial: Record<string, string>; onClose: () => void;
  people: Record<string, { name: string }>; workspaces: { id: string; name: string }[]; sprints: { id: string; name: string }[];
}) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [edit, setEdit] = useState(initial);
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={t("work.addTaskTitle")}
      actions={<><Button onClick={onClose}>{t("common.cancel")}</Button><Button variant="primary" onClick={async () => { const r = await run(() => saveTask(slug, null, { name: edit.name!, ownerId: edit.ownerId || null, workspaceId: edit.workspaceId || null, sprintId: edit.sprintId || null, status: (edit.status || "to_do") as TaskStatus, priority: (edit.priority || null) as never, due: edit.due || null })); if (r.ok) onClose(); }}>{t("common.save")}</Button></>}>
      <Field label={t("plan.f.name")}><TextInput autoFocus value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label={t("plan.f.owner")}><Select options={Object.entries(people).map(([value, p]) => ({ value, label: p.name }))} placeholder={t("common.none")} value={edit.ownerId ?? ""} onChange={(v) => setEdit({ ...edit, ownerId: v })} /></Field>
        <Field label={t("work.workspace")}><Select options={workspaces.map((w) => ({ value: w.id, label: w.name }))} placeholder={t("common.none")} value={edit.workspaceId ?? ""} onChange={(v) => setEdit({ ...edit, workspaceId: v })} /></Field>
        <Field label={t("work.sprint")}><Select options={sprints.map((s) => ({ value: s.id, label: s.name }))} placeholder={t("common.none")} value={edit.sprintId ?? ""} onChange={(v) => setEdit({ ...edit, sprintId: v })} /></Field>
        <Field label={t("work.priority")}><Select options={PRIORITIES.map((p) => ({ value: p, label: t(`priority.${p}`) }))} value={edit.priority ?? ""} onChange={(v) => setEdit({ ...edit, priority: v })} /></Field>
        <Field label={t("plan.f.due")}><TextInput type="date" value={edit.due ?? ""} onChange={(e) => setEdit({ ...edit, due: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}
