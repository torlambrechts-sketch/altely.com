"use client";
import { useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { Button } from "../Button";
import { Modal } from "../Modal";
import { Field, TextArea, TextInput } from "../Field";
import { StatusPill } from "../StatusPill";
import { suggestTitle, decideSuggestion } from "@/lib/db/suggestionActions";
import type { SuggestionRow } from "./types";

const PILL = { pending: "at_risk", accepted: "completed", declined: "not_started" } as const;

/** "Suggest a title": for people who see an objective or key result but cannot edit it (AC21). */
export function SuggestButton({ on, id, title }: { on: "objective" | "kr"; id: string; title: string }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(title);
  const [note, setNote] = useState("");
  return <>
    <Button onClick={() => { setValue(title); setNote(""); setOpen(true); }}>{t("suggest.button")}</Button>
    {open && <Modal open onOpenChange={setOpen} title={t("suggest.title")}>
      <form className="flex flex-col gap-4" data-suggest-form onSubmit={async (e) => { e.preventDefault(); const r = await run(() => suggestTitle(slug, on, id, { value, note })); if (r.ok) setOpen(false); }}>
        <p className="m-0 text-sm text-fg-2">{t("suggest.help")}</p>
        <Field label={t("suggest.newTitle")}><TextInput required maxLength={120} value={value} onChange={(e) => setValue(e.target.value)} /></Field>
        <Field label={t("suggest.note")}><TextArea maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <div className="flex justify-end gap-2"><Button type="button" onClick={() => setOpen(false)}>{t("common.cancel")}</Button><Button type="submit" variant="primary">{t("suggest.send")}</Button></div>
      </form>
    </Modal>}
  </>;
}

/** Suggested titles on an item; editors accept or decline pending ones. */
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
          <li key={s.id} className="flex flex-col gap-1 rounded-box border border-line-subtle p-3" data-suggestion={s.status}>
            <span className="flex items-center gap-2 text-sm"><StatusPill status={PILL[s.status]} label={t(`suggest.status.${s.status}`)} /><b className="text-fg">{s.value}</b></span>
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
