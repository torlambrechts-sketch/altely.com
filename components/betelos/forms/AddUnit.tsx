"use client";
import { useState } from "react";
import { Modal } from "../Modal";
import { Button } from "../Button";
import { Field, Select, TextInput, type Option } from "../Field";
import { useWrite } from "../useWrite";
import { useApp, useT } from "../Strings";
import { addUnit } from "@/lib/db/actions";
import { UNIT_TYPES, type UnitType } from "@/lib/domain/enums";

export function AddUnitButton({ units, people, variant = "primary" }: { units: Option[]; people: Option[]; variant?: "primary" | "outline" }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ name: "", type: "team" as UnitType, parentId: units[0]?.value ?? "", leadId: "", headcount: "0" });
  const [err, setErr] = useState("");
  const save = async () => {
    const r = await run(() => addUnit(slug, { ...v, parentId: v.parentId || null, leadId: v.leadId || null, headcount: Number(v.headcount) || 0 }));
    if (!r.ok) return setErr(r.message);
    setOpen(false);
    setV({ ...v, name: "" });
  };
  return (
    <>
      <Button variant={variant} onClick={() => { setErr(""); setOpen(true); }}>{t("org.addUnit")}</Button>
      <Modal open={open} onOpenChange={setOpen} title={t("org.addUnitTitle")}
        actions={<><Button onClick={() => setOpen(false)}>{t("common.cancel")}</Button><Button variant="primary" onClick={save}>{t("common.save")}</Button></>}>
        <Field label={t("org.form.name")}><TextInput autoFocus value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label={t("org.form.type")}><Select options={UNIT_TYPES.filter((x) => x !== "group").map((x) => ({ value: x, label: t(`unitType.${x}`) }))} value={v.type} onChange={(x) => setV({ ...v, type: x as UnitType })} /></Field>
          <Field label={t("org.form.parent")}><Select options={units} value={v.parentId} onChange={(x) => setV({ ...v, parentId: x })} /></Field>
          <Field label={t("org.form.lead")}><Select options={people} value={v.leadId} placeholder={t("common.none")} onChange={(x) => setV({ ...v, leadId: x })} /></Field>
          <Field label={t("org.form.headcount")}><TextInput type="number" min={0} value={v.headcount} onChange={(e) => setV({ ...v, headcount: e.target.value })} /></Field>
        </div>
        {err && <p role="alert" className="m-0 text-[14px] text-[var(--st-off-tx)]">{err}</p>}
      </Modal>
    </>
  );
}
