"use client";
import { useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { Button } from "../Button";
import { Modal } from "../Modal";
import { Field, TextArea, TextInput, Select } from "../Field";
import { StatusPill } from "../StatusPill";
import { suggestTitle, decideSuggestion } from "@/lib/db/suggestionActions";
import type { SuggestionRow } from "./types";

const PILL = { pending: "at_risk", accepted: "completed", declined: "not_started" } as const;

/** "Suggest an edit": a new title (AC21) or, on a key result, a new target; for people who see the item but cannot edit it. */
export function SuggestButton({ on, id, title, target }: { on: "objective" | "kr"; id: string; title: string; /** The key result's target as text: offers "Target" as the field. */ target?: string }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(title);
  const [note, setNote] = useState("");
  const [field, setField] = useState<"title" | "target">("title");
  return <>
    <Button onClick={() => { setField("title"); setValue(title); setNote(""); setOpen(true); }}>{t(target ? "suggest.buttonAny" : "suggest.button")}</Button>
    {open && <Modal open onOpenChange={setOpen} title={t(target ? "suggest.titleAny" : "suggest.title")}>
      <form className="flex flex-col gap-4" data-suggest-form onSubmit={async (e) => { e.preventDefault(); const r = await run(() => suggestTitle(slug, on, id, { value, note, field })); if (r.ok) setOpen(false); }}>
        <p className="m-0 text-sm text-fg-2">{t("suggest.help")}</p>
        {target && <Field label={t("suggest.field")}><Select value={field} onChange={(v) => { setField(v as typeof field); setValue(v === "target" ? "" : title); }} options={[{ value: "title", label: t("suggest.field.title") }, { value: "target", label: t("suggest.field.target") }]} /></Field>}
        {field === "target" && <p className="m-0 text-sm text-fg-2">{t("suggest.targetNow", { target: target ?? "—" })}</p>}
        <Field label={t(field === "target" ? "suggest.newTarget" : "suggest.newTitle")}>{field === "target" ? <TextInput required inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} /> : <TextInput required maxLength={120} value={value} onChange={(e) => setValue(e.target.value)} />}</Field>
        <Field label={t("suggest.note")}><TextArea maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <div className="flex justify-end gap-2"><Button type="button" onClick={() => setOpen(false)}>{t("common.cancel")}</Button><Button type="submit" variant="primary">{t("suggest.send")}</Button></div>
      </form>
    </Modal>}
  </>;
}

/** Suggested edits on an item (titles, and targets on key results); editors accept or decline pending ones. */
export function SuggestionList({ rows }: { rows?: SuggestionRow[] }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  if (!rows?.length) return null;
  return (
    <section className="flex flex-col gap-2" data-suggestions>
      <h3 className="m-0 text-base font-bold text-fg">{t("suggest.box")}</h3>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {rows.map((s) => (
          <li key={s.id} className="flex flex-col gap-2 rounded-box border border-line p-4" data-suggestion={s.status} data-suggestion-field={s.field ?? "title"}>
            <span className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-caps text-fg-muted">{t("suggest.edit")}<StatusPill status={PILL[s.status]} label={t(`suggest.status.${s.status}`)} /></span>
            <span className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-fg-muted">{t(s.field === "target" ? "suggest.field.target" : "suggest.field.title")}</span>
              {s.before && <><s className="text-fg-muted">{s.before}</s><span aria-hidden className="text-fg-muted">→</span></>}
              <b className="text-fg">{s.value}</b>
            </span>
            {s.note && <p className="m-0 text-sm text-fg-2">{s.note}</p>}
            <span className="text-xs text-fg-muted">{t("change.by", { name: s.by?.name ?? "—", date: s.atLabel })}</span>
            {s.canDecide && <span className="flex justify-end gap-2">
              <Button onClick={() => run(() => decideSuggestion(slug, s.id, false))}>{t("suggest.decline")}</Button>
              <Button variant="primary" onClick={() => run(() => decideSuggestion(slug, s.id, true))}>{t("suggest.accept")}</Button>
            </span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
