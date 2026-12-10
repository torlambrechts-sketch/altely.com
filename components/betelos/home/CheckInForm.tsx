"use client";
import { useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { Field, Select, TextArea, TextInput } from "../Field";
import { Button } from "../Button";
import { checkIn } from "@/lib/db/okrActions";
import { CHECKIN_STATUSES, type CheckinStatus } from "@/lib/domain/enums";
import { confidenceBand, calcStatus, progress } from "@/lib/domain/okr";
import type { KrRow } from "./types";

const SCORES = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1];

/**
 * This week's check-in on a key result: value, status, confidence (1–10) and one sentence.
 * Shows the last value and the value expected now. "No change" keeps the value; "Skip this week" needs a reason. Saving shows a toast with Undo.
 */
export function CheckInForm({ kr, onDone }: { kr: KrRow; onDone: () => void }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [value, setValue] = useState(String(kr.value ?? ""));
  const [override, setOverride] = useState<CheckinStatus | "">("");
  const [reason, setReason] = useState("");
  const [conf, setConf] = useState(kr.confidence ? String(kr.confidence) : "");
  const [note, setNote] = useState("");
  const [skip, setSkip] = useState(false);
  const [when, setWhen] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const send = async (input: Parameters<typeof checkIn>[2]) => {
    setBusy(true);
    const r = await run(() => checkIn(slug, kr.id, input));
    setBusy(false);
    if (r.ok) onDone(); else setError(r.message);
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (skip) { if (note.trim().length < 3) { setError(t("checkin.err.skipReason")); return; } return send({ value: kr.value ?? 0, note, skipped: true }); }
    if (value.trim() === "" || !Number.isFinite(Number(value))) { setError(t("checkin.err.value")); return; }
    if (!conf) { setError(t("checkin.err.confidence")); return; }
    if (override && reason.trim().length < 3) { setError(t("checkin.err.overrideReason")); return; }
    return send({ value: Number(value), note, confidence: Number(conf), override: override || null, overrideReason: reason, effectiveOn: when || null });
  };
  // The status the check-in will get unless overridden: progress against the expected line (and confidence).
  const n = Number(value);
  const calc = kr.edit && value.trim() !== "" && Number.isFinite(n) ? calcStatus({ progress: progress(kr.edit, n), expected: kr.expectedPct ?? 0, confidence: conf ? Number(conf) : null }) : null;
  return (
    <form onSubmit={save} className="flex flex-col gap-4 rounded-box border border-line bg-page p-4" data-checkin-form>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="m-0 text-base font-bold text-fg">{skip ? t("checkin.skipTitle") : t("checkin.title")}</h3>
        <span className="text-xs text-fg-muted" data-checkin-context>{[t("checkin.last", { value: kr.valueShort ?? "—" }), kr.expectedText ? t("checkin.expected", { value: kr.expectedText }) : ""].filter(Boolean).join(" · ")}</span>
      </div>
      {!skip && <div className="grid grid-cols-2 gap-4">
        <Field label={t("checkin.value", { target: kr.targetText ?? "" })}><TextInput inputMode="decimal" value={value} onChange={(e) => { setValue(e.target.value); setError(null); }} /></Field>
        <Field label={t("checkin.confidence")}><Select value={conf} placeholder={t("checkin.confidencePick")} onChange={(v) => { setConf(v); setError(null); }} options={SCORES.map((n) => ({ value: String(n), label: `${n} · ${t(`checkin.band.${confidenceBand(n)}`)}` }))} /></Field>
      </div>}
      {!skip && <Field label={t("checkin.status")}><Select value={override} onChange={(v) => { setOverride(v as CheckinStatus | ""); setError(null); }} placeholder={calc ? t("checkin.calculated", { status: t(`okr.status.${calc}`) }) : t("checkin.calculatedNone")} options={CHECKIN_STATUSES.filter((s) => s !== calc).map((s) => ({ value: s, label: t("checkin.overrideTo", { status: t(`okr.status.${s}`) }) }))} /></Field>}
      {!skip && <Field label={t("checkin.effective")}><TextInput type="date" value={when} onChange={(e) => { setWhen(e.target.value); setError(null); }} /></Field>}
      {!skip && override && <Field label={t("checkin.overrideReason")}><TextInput maxLength={200} value={reason} onChange={(e) => { setReason(e.target.value); setError(null); }} /></Field>}
      <Field label={skip ? t("checkin.skipReason") : t("checkin.note")}><TextArea maxLength={280} rows={2} value={note} onChange={(e) => { setNote(e.target.value); setError(null); }} placeholder={skip ? t("checkin.skipPlaceholder") : t("checkin.notePlaceholder")} /></Field>
      {error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" disabled={busy}>{skip ? t("checkin.skipSave") : t("checkin.save")}</Button>
        {!skip && kr.value !== undefined && <Button type="button" variant="outline" disabled={busy} onClick={() => { setValue(String(kr.value)); setError(null); }}>{t("checkin.noChange")}</Button>}
        <Button type="button" variant="ghost" onClick={() => { setSkip(!skip); setError(null); }}>{skip ? t("checkin.unskip") : t("checkin.skip")}</Button>
        <Button type="button" variant="ghost" onClick={onDone}>{t("common.cancel")}</Button>
      </div>
    </form>
  );
}
