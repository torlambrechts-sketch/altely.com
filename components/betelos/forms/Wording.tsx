"use client";
import { useState } from "react";
import { Button } from "../Button";
import { ContentBox } from "../ContentBox";
import { Field, Select, TextInput } from "../Field";
import { useWrite } from "../useWrite";
import { useApp, useT } from "../Strings";
import { saveWording } from "@/lib/db/cycleActions";
import { OBJECTIVE_TERMS, KR_TERMS } from "@/lib/domain/terms";

/** Settings › OKRs › Wording and status (F19, F7): the organisation's words for objectives and key results, and the status thresholds. */
export function WordingSettings({ objective, keyResult, risk, off, canEdit }: { objective: string; keyResult: string; risk: number; off: number; canEdit: boolean }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [o, setO] = useState(objective); const [k, setK] = useState(keyResult);
  const [r, setR] = useState(String(risk)); const [f, setF] = useState(String(off));
  const [error, setError] = useState("");
  const save = async () => { const x = await run(() => saveWording(slug, { objective: o as never, keyResult: k as never, risk: Number(r), off: Number(f) })); setError(x.ok ? "" : x.message);  };
  return (
    <ContentBox boxKey="settings.okrs.wording" title={t("wording.box")} sub={t("wording.sub")}>
      <div className="flex flex-col gap-4" data-wording-form>
        <div className="grid grid-cols-2 gap-4">
          <Field label={t("wording.objective")}><Select value={o} disabled={!canEdit} onChange={setO} options={OBJECTIVE_TERMS.map((x) => ({ value: x, label: x }))} /></Field>
          <Field label={t("wording.keyResult")}><Select value={k} disabled={!canEdit} onChange={setK} options={KR_TERMS.map((x) => ({ value: x, label: x }))} /></Field>
          <Field label={t("wording.risk")}><TextInput type="number" min={1} max={50} value={r} disabled={!canEdit} onChange={(e) => setR(e.target.value)} /></Field>
          <Field label={t("wording.off")}><TextInput type="number" min={2} max={90} value={f} disabled={!canEdit} onChange={(e) => setF(e.target.value)} /></Field>
        </div>
        <p className="m-0 text-sm text-fg-2">{t("wording.help")}</p>
        {error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>}
        {canEdit && <span><Button variant="primary" onClick={save}>{t("common.save")}</Button></span>}
      </div>
    </ContentBox>
  );
}
