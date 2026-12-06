"use client";
import { useState } from "react";
import { Modal } from "../Modal";
import { Button } from "../Button";
import { Field, Select, TextInput, type Option } from "../Field";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { addPlanItem, updatePlanItem } from "@/lib/db/strategyActions";
import { STATUSES, INITIATIVE_STATUSES, type InitiativeStatus } from "@/lib/domain/enums";
import { calculatedInitiativeStatus } from "@/lib/domain/progress";
import type { PlanTable } from "./types";

type Values = Record<string, string>;
export type ItemTarget = { table: PlanTable; id?: string; values: Values; parent?: Values; parentName?: string };

/** Add or edit a pillar, objective, key result or initiative. Fields depend on the type. */
export function PlanItemModal({ target, onClose, people, pillars }: { target: ItemTarget; onClose: () => void; people: Option[]; pillars: Option[] }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [v, setV] = useState<Values>(target.values);
  const [err, setErr] = useState("");
  const set = (k: string) => (x: string) => setV((p) => ({ ...p, [k]: x }));
  const input = (k: string, type = "text") => <TextInput type={type} value={v[k] ?? ""} onChange={(e) => set(k)(e.target.value)} />;
  const calc: InitiativeStatus | null = target.table === "initiatives" ? calculatedInitiativeStatus({ progress: Number(v.progress ?? 0), start: v.start || null, due: v.due || null }) : null;
  const overridden = !!calc && (v.status ?? "not_started") !== calc;
  const type = { pillars: "pillar", objectives: "objective", keyResults: "key_result", initiatives: "initiative" }[target.table];

  const save = async () => {
    const values: Record<string, unknown> = { ...target.parent, ...v };
    for (const k of ["ownerId", "pillarId", "due", "start"]) if (values[k] === "") values[k] = null;
    if (target.table === "initiatives") values.overrideReason = overridden ? (v.overrideReason ?? "") : null;
    const r = await run(() => target.id ? updatePlanItem(slug, target.table, target.id, values) : addPlanItem(slug, target.table, values));
    if (!r.ok) return setErr(r.message);
    onClose();
  };

  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={t(target.id ? `plan.edit.${type}` : `plan.add.${type}`)}
      actions={<><Button onClick={onClose}>{t("common.cancel")}</Button><Button variant="primary" onClick={save}>{t("common.save")}</Button></>}>
      <Field label={t("plan.f.name")}>{input("name")}</Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label={t("plan.f.owner")}><Select options={people} value={v.ownerId ?? ""} placeholder={t("common.none")} onChange={set("ownerId")} /></Field>
        {target.table === "pillars" && <div />}
        {target.table === "objectives" && <Field label={t("plan.f.pillar")}><Select options={pillars} value={v.pillarId ?? ""} placeholder={t("common.none")} onChange={set("pillarId")} /></Field>}
        {target.table === "keyResults" && <Field label={t("plan.f.status")}><Select options={STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) }))} value={v.status ?? "not_started"} onChange={set("status")} /></Field>}
        {target.table === "initiatives" && <Field label={t("plan.f.status")}><Select options={INITIATIVE_STATUSES.map((s) => ({ value: s, label: t(`iniStatus.${s}`) }))} value={v.status ?? "not_started"} onChange={set("status")} /></Field>}
        {target.table === "keyResults" && <>
          <Field label={t("plan.f.baseline")}>{input("baseline", "number")}</Field>
          <Field label={t("plan.f.current")}>{input("current", "number")}</Field>
          <Field label={t("plan.f.target")}>{input("target", "number")}</Field>
          <Field label={t("plan.f.unit")}>{input("unitLabel")}</Field>
        </>}
        {target.table === "initiatives" && <>
          <Field label={t("plan.f.progress")}>{input("progress", "number")}</Field>
          <Field label={t("plan.f.start")}>{input("start", "date")}</Field>
          <Field label={t("plan.f.due")}>{input("due", "date")}</Field>
        </>}
        {target.table === "objectives" && <Field label={t("plan.f.due")}>{input("due", "date")}</Field>}
      </div>
      {target.table === "pillars" && <Field label={t("plan.f.description")}>{input("description")}</Field>}
      {calc && <p className="m-0 text-[14px] text-t2">{t("plan.calculated", { status: t(`iniStatus.${calc}`) })}</p>}
      {overridden && <Field label={t("plan.f.overrideReason")}>{input("overrideReason")}</Field>}
      {err && <p role="alert" className="m-0 text-[14px] text-[var(--st-off-tx)]">{err}</p>}
    </Modal>
  );
}
