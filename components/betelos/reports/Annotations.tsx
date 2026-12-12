"use client";
import { useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { ContentBox } from "../ContentBox";
import { Button } from "../Button";
import { Field, Select, TextInput } from "../Field";
import { ConfirmDelete } from "../Modal";
import { addAnnotation, deleteAnnotation } from "@/lib/db/reportActions";
import type { AnnotationRow } from "@/lib/db/reports";

/** F11: dated events ("price change") that show as markers on every progress chart for their scope. Admins add them anywhere, leads for their teams. */
export function AnnotationsBox({ rows, units, canAdd, canEverywhere = false }: { rows: AnnotationRow[]; units: { value: string; label: string }[]; canAdd: boolean; /** Admins may add org-wide events. */ canEverywhere?: boolean }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [on, setOn] = useState(""); const [label, setLabel] = useState(""); const [unit, setUnit] = useState(canEverywhere ? "" : units[0]?.value ?? ""); const [error, setError] = useState<string | null>(null);
  const [del, setDel] = useState<AnnotationRow | null>(null);
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await run(() => addAnnotation(slug, { on, label, unitId: unit || null }));
    if (r.ok) { setOn(""); setLabel(""); setError(null); } else setError(r.message);
  };
  return (
    <ContentBox boxKey="reports.annotations" title={t("annotate.title")} sub={t("annotate.sub")}>
      <div className="flex flex-col gap-4 p-6 text-sm">
        {rows.length ? <ul className="m-0 flex flex-col gap-2 p-0">{rows.map((a) => (
          <li key={a.id} className="flex items-center gap-3 text-fg-2" data-annotation={a.label}>
            <span className="text-xs text-fg-muted">{a.on}</span><span className="flex-1">{a.label}</span><span className="text-xs text-fg-muted">{a.unit ?? t("annotate.everywhere")}</span>
            {a.canDelete && <Button size="sm" variant="ghost" aria-label={`${t("common.delete")}: ${a.label}`} onClick={() => setDel(a)}>{t("common.delete")}</Button>}
          </li>))}</ul> : <p className="m-0 text-fg-muted">{t("annotate.empty")}</p>}
        {canAdd && <form onSubmit={add} className="flex flex-col gap-3" data-annotation-form>
          <Field label={t("annotate.on")}><TextInput type="date" value={on} onChange={(e) => setOn(e.target.value)} /></Field>
          <Field label={t("annotate.label")}><TextInput maxLength={60} value={label} placeholder={t("annotate.placeholder")} onChange={(e) => setLabel(e.target.value)} /></Field>
          <Field label={t("annotate.scope")}><Select value={unit} placeholder={canEverywhere ? t("annotate.everywhere") : undefined} onChange={setUnit} options={units} /></Field>
          {error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>}
          <div><Button type="submit" variant="primary">{t("annotate.add")}</Button></div>
        </form>}
      </div>
      {del && <ConfirmDelete open onOpenChange={(o) => !o && setDel(null)} title={t("annotate.deleteTitle", { label: del.label })} body={t("annotate.deleteBody")} onConfirm={() => { run(() => deleteAnnotation(slug, del.id)); setDel(null); }} />}
    </ContentBox>
  );
}
