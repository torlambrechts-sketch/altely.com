"use client";
import { useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { Button } from "../Button";
import { Modal } from "../Modal";
import { Field, TextArea } from "../Field";
import { updateFoundation } from "@/lib/db/strategyActions";

export type FoundationText = { purpose: string; ambition: string; howWeWork: string[] };

/** Header action on Strategy › Foundation (admins): edit purpose, ambition and how we work (one rule per line). */
export function FoundationEditButton({ value }: { value: FoundationText }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [open, setOpen] = useState(false);
  const [purpose, setPurpose] = useState(value.purpose);
  const [ambition, setAmbition] = useState(value.ambition);
  const [how, setHow] = useState(value.howWeWork.join("\n"));
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    const r = await run(() => updateFoundation(slug, { purpose, ambition, howWeWork: how.split("\n").map((x) => x.trim()).filter(Boolean) }));
    if (r.ok) setOpen(false); else setError(r.message);
  };
  return <>
    <Button variant="primary" onClick={() => { setPurpose(value.purpose); setAmbition(value.ambition); setHow(value.howWeWork.join("\n")); setError(null); setOpen(true); }}>{t("common.edit")}</Button>
    <Modal open={open} onOpenChange={setOpen} title={t("foundation.editTitle")}
      actions={<><Button onClick={() => setOpen(false)}>{t("common.cancel")}</Button><Button variant="primary" onClick={save}>{t("common.save")}</Button></>}>
      <Field label={t("foundation.purpose")}><TextArea rows={2} value={purpose} onChange={(e) => setPurpose(e.target.value)} /></Field>
      <Field label={t("foundation.ambition")}><TextArea rows={2} value={ambition} onChange={(e) => setAmbition(e.target.value)} /></Field>
      <Field label={t("foundation.how")}><TextArea rows={5} value={how} onChange={(e) => setHow(e.target.value)} /></Field>
      {error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>}
    </Modal>
  </>;
}
