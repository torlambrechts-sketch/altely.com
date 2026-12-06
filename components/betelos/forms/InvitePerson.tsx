"use client";
import { useState } from "react";
import { Modal } from "../Modal";
import { Button } from "../Button";
import { Field, Select, TextInput, type Option } from "../Field";
import { useWrite } from "../useWrite";
import { useApp, useT } from "../Strings";
import { invitePerson } from "@/lib/db/actions";

export function InvitePersonButton({ units, roles, variant = "primary" }: { units: Option[]; roles: Option[]; variant?: "primary" | "outline" }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [open, setOpen] = useState(false);
  const blank = { name: "", email: "", title: "", roleId: roles[roles.length > 2 ? 2 : 0]?.value ?? "", unitId: units[0]?.value ?? "" };
  const [v, setV] = useState(blank);
  const [err, setErr] = useState("");
  const save = async () => {
    const r = await run(() => invitePerson(slug, { ...v, roleId: v.roleId || null, unitId: v.unitId || null }));
    if (!r.ok) return setErr(r.message);
    setOpen(false);
    setV(blank);
  };
  return (
    <>
      <Button variant={variant} onClick={() => { setErr(""); setOpen(true); }}>{t("org.inviteUser")}</Button>
      <Modal open={open} onOpenChange={setOpen} title={t("org.inviteTitle")}
        actions={<><Button onClick={() => setOpen(false)}>{t("common.cancel")}</Button><Button variant="primary" onClick={save}>{t("common.save")}</Button></>}>
        <div className="grid grid-cols-2 gap-4">
          <Field label={t("org.form.name")}><TextInput autoFocus value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></Field>
          <Field label={t("org.form.email")}><TextInput type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} /></Field>
          <Field label={t("org.form.title")}><TextInput value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} /></Field>
          <Field label={t("org.col.role")}><Select options={roles} value={v.roleId} onChange={(x) => setV({ ...v, roleId: x })} /></Field>
          <Field label={t("org.col.unit")}><Select options={units} value={v.unitId} onChange={(x) => setV({ ...v, unitId: x })} /></Field>
        </div>
        {err && <p role="alert" className="m-0 text-[14px] text-[var(--st-off-tx)]">{err}</p>}
      </Modal>
    </>
  );
}
