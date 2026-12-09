"use client";
import { useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { Field, Select, TextArea, TextInput } from "../Field";
import { Button } from "../Button";
import { checkIn } from "@/lib/db/okrActions";
import { CHECKIN_STATUSES, type CheckinStatus } from "@/lib/domain/enums";
import type { KrRow } from "./types";

/** This week's check-in on a key result: value, status and one sentence. Saving shows a toast with Undo. */
export function CheckInForm({ kr, onDone }: { kr: KrRow; onDone: () => void }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [value, setValue] = useState(String(kr.value ?? ""));
  const [status, setStatus] = useState<CheckinStatus>(kr.status ?? "on_track");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (value.trim() === "" || !Number.isFinite(Number(value))) { setError(t("checkin.err.value")); return; }
    setBusy(true);
    const r = await run(() => checkIn(slug, kr.id, { value: Number(value), status, note }));
    setBusy(false);
    if (r.ok) onDone(); else setError(r.message);
  };
  return (
    <form onSubmit={save} className="flex flex-col gap-4 rounded-box border border-line bg-page p-4" data-checkin-form>
      <h3 className="m-0 text-base font-bold text-fg">{t("checkin.title")}</h3>
      <div className="grid grid-cols-2 gap-4">
        <Field label={t("checkin.value", { target: kr.targetText ?? "" })}><TextInput inputMode="decimal" value={value} onChange={(e) => { setValue(e.target.value); setError(null); }} /></Field>
        <Field label={t("checkin.status")}><Select value={status} onChange={(v) => setStatus(v as CheckinStatus)} options={CHECKIN_STATUSES.map((s) => ({ value: s, label: t(`okr.status.${s}`) }))} /></Field>
      </div>
      <Field label={t("checkin.note")}><TextArea maxLength={280} rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("checkin.notePlaceholder")} /></Field>
      {error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" variant="primary" disabled={busy}>{t("checkin.save")}</Button>
        <Button type="button" variant="ghost" onClick={onDone}>{t("common.cancel")}</Button>
      </div>
    </form>
  );
}
