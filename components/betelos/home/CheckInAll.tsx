"use client";
import { useId, useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { Button } from "../Button";
import { Modal } from "../Modal";
import { Field, Select, TextInput } from "../Field";
import { ViewSwitch } from "../ViewSwitch";
import { StatusPill } from "../StatusPill";
import { checkInAll } from "@/lib/db/okrActions";
import { calcStatus, progress } from "@/lib/domain/okr";
import { CHECKIN_STATUSES } from "@/lib/domain/enums";
import type { CheckinStatus } from "@/lib/domain/enums";
import type { KrRow } from "./types";

const SCALE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
type Row = { value: string; conf: string; note: string; skip: boolean; override: CheckinStatus | ""; reason: string };
const EMPTY = { skip: false, override: "" as const, reason: "" };

/** P4 fast entry (AC5): all my due key results in one form, Tab between fields, "No change", Skip (with a reason) and a status override per row, and one Submit all with one Undo. */
export function CheckInAll({ krs, health = [] }: { krs: KrRow[]; /** F16: my health metrics without a value this week. */ health?: { id: string; title: string; last: string | null }[] }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const due = krs.filter((k) => k.canCheckIn);
  const init = () => Object.fromEntries(due.map((k) => [k.id, { value: "", conf: k.confidence ? String(k.confidence) : "", note: "", ...EMPTY }]));
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Record<string, Row>>(init);
  const [error, setError] = useState<{ id?: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [hv, setHv] = useState<Record<string, string>>({});
  const formId = useId();
  const week = due[0]?.trend?.week;
  if (!due.length && !health.length) return null;
  const row = (id: string): Row => rows[id] ?? { value: "", conf: due.find((k) => k.id === id)?.confidence ? String(due.find((k) => k.id === id)!.confidence) : "", note: "", ...EMPTY };
  const set = <K extends keyof Row>(id: string, k: K, v: Row[K]) => { setRows({ ...rows, [id]: { ...row(id), [k]: v } }); setError(null); };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const filled = due.filter((k) => row(k.id).skip || row(k.id).value.trim() !== "");
    const hs = health.filter((m) => (hv[m.id] ?? "").trim() !== "");
    if (!filled.length && !hs.length) { setError({ text: t("checkin.err.none") }); return; }
    for (const m of hs) if (!Number.isFinite(Number(hv[m.id]))) { setError({ id: m.id, text: t("checkin.err.valueOf", { kr: m.title }) }); return; }
    for (const k of filled) {
      const r = row(k.id);
      if (r.skip) { if (r.note.trim().length < 3) { setError({ id: k.id, text: t("checkin.err.skipReasonOf", { kr: k.title }) }); return; } continue; }
      if (r.override && r.reason.trim().length < 3) { setError({ id: k.id, text: t("checkin.err.overrideReasonOf", { kr: k.title }) }); return; }
      if (!Number.isFinite(Number(r.value))) { setError({ id: k.id, text: t("checkin.err.valueOf", { kr: k.title }) }); return; }
      if (!r.conf) { setError({ id: k.id, text: t("checkin.err.confidenceOf", { kr: k.title }) }); return; }
    }
    setBusy(true);
    const x = await run(() => checkInAll(slug, filled.map((k) => { const r = row(k.id); return r.skip ? { krId: k.id, value: k.value ?? 0, note: r.note, skipped: true } : { krId: k.id, value: Number(r.value), confidence: Number(r.conf), note: r.note, override: r.override || null, overrideReason: r.reason }; }), hs.map((m) => ({ id: m.id, value: Number(hv[m.id]) }))));
    setBusy(false);
    if (x.ok) { setOpen(false); setRows(init()); setHv({}); } else setError({ id: (x as { failedKrId?: string }).failedKrId, text: x.message });
  };
  return <>
    <Button variant="primary" onClick={() => setOpen(true)}>{t("checkin.all", { n: due.length + health.length })}</Button>
    <Modal side open={open} onOpenChange={setOpen} title={t(due.length === 1 ? "form.checkin.title1" : "form.checkin.titleN", { n: due.length })}
      context={week ? t("form.checkin.ctx", { n: week }) : t("checkin.allTitle")}
      actions={<><Button type="button" onClick={() => setOpen(false)}>{t("common.cancel")}</Button><Button type="submit" form={formId} variant="primary" disabled={busy}>{t("checkin.submitAll")}</Button></>}>
      <form id={formId} onSubmit={submit} className="flex flex-col gap-4" data-checkin-all>
        <p className="m-0 text-sm text-fg-2">{t("checkin.allSub")}</p>
        {due.map((k) => {
          const r = row(k.id); const n = Number(r.value);
          const calc = !r.skip && k.edit && r.value.trim() !== "" && Number.isFinite(n) ? calcStatus({ progress: progress(k.edit, n), expected: k.expectedPct ?? 0, confidence: r.conf ? Number(r.conf) : null }) : null;
          return (
            <fieldset key={k.id} className="m-0 flex flex-col gap-2 rounded-box border border-line p-3" data-checkin-row={k.title} aria-invalid={error?.id === k.id || undefined}>
              <legend className="px-1 text-sm font-semibold text-fg">{k.title}</legend>
              <span className="flex items-center gap-3 text-xs text-fg-muted">
                <span className="flex-1">{[t("checkin.last", { value: k.valueShort ?? "—" }), k.expectedText ? t("checkin.expected", { value: k.expectedText }) : ""].filter(Boolean).join(" · ")}</span>
                {r.skip ? <span data-row-skipped>{t("checkin.skipped")}</span> : (r.override || calc) && <StatusPill status={(r.override || calc)!} label={t(`okr.status.${r.override || calc}`)} />}
              </span>
              {r.skip
                ? <span className="grid grid-cols-4 items-center gap-2">
                    <span className="col-span-3"><TextInput aria-label={t("checkin.skipReasonFor", { kr: k.title })} maxLength={280} placeholder={t("checkin.skipPlaceholder")} value={r.note} onChange={(e) => set(k.id, "note", e.target.value)} /></span>
                    <Button type="button" variant="ghost" aria-pressed onClick={() => set(k.id, "skip", false)}>{t("checkin.unskip")}</Button>
                  </span>
                : <>
                  <span className="flex items-end gap-2">
                    <span className="flex-1"><Field label={t("form.wasValue", { value: k.valueShort ?? "—" })}><TextInput aria-label={t("checkin.valueFor", { kr: k.title })} inputMode="decimal" placeholder={t("checkin.value", { target: k.targetText ?? "" })} value={r.value} onChange={(e) => set(k.id, "value", e.target.value)} /></Field></span>
                    <Button type="button" variant="outline" disabled={k.value === undefined} onClick={() => set(k.id, "value", String(k.value ?? ""))}>{t("checkin.noChange")}</Button>
                  </span>
                  <span className="flex flex-col gap-2" data-confidence-scale>
                    <span className="text-sm font-semibold text-fg-muted" aria-hidden>{t("kr.confidence")}</span>
                    <ViewSwitch radio label={t("checkin.confidenceFor", { kr: k.title })} value={r.conf} onChange={(v) => set(k.id, "conf", v)} options={SCALE.map((n) => ({ value: String(n), label: String(n) }))} />
                  </span>
                  <TextInput aria-label={t("checkin.noteFor", { kr: k.title })} maxLength={280} placeholder={t("checkin.note")} value={r.note} onChange={(e) => set(k.id, "note", e.target.value)} />
                  <span className="grid grid-cols-4 items-center gap-2">
                    <span className="col-span-2"><Select aria-label={t("checkin.statusFor", { kr: k.title })} value={r.override} placeholder={calc ? t("checkin.calculated", { status: t(`okr.status.${calc}`) }) : t("checkin.calculatedNone")} onChange={(v) => set(k.id, "override", v as CheckinStatus | "")} options={CHECKIN_STATUSES.filter((s) => s !== calc).map((s) => ({ value: s, label: t("checkin.overrideTo", { status: t(`okr.status.${s}`) }) }))} /></span>
                    <span>{r.override && <TextInput aria-label={t("checkin.overrideReasonFor", { kr: k.title })} maxLength={200} placeholder={t("checkin.overrideReason")} value={r.reason} onChange={(e) => set(k.id, "reason", e.target.value)} />}</span>
                    <Button type="button" variant="ghost" onClick={() => set(k.id, "skip", true)}>{t("checkin.skip")}</Button>
                  </span>
                </>}
            </fieldset>
          );
        })}
        {health.length > 0 && <fieldset className="m-0 flex flex-col gap-2 rounded-box border border-line p-3" data-checkin-health>
          <legend className="px-1 text-sm font-semibold text-fg">{t("checkin.healthTitle")}</legend>
          {health.map((m) => <span key={m.id} className="grid grid-cols-4 items-center gap-2" data-health-row={m.title}>
            <span className="col-span-2 text-sm text-fg">{m.title}<span className="block text-xs text-fg-muted">{t("checkin.last", { value: m.last ?? "—" })}</span></span>
            <TextInput aria-label={t("checkin.valueFor", { kr: m.title })} inputMode="decimal" value={hv[m.id] ?? ""} onChange={(e) => { setHv({ ...hv, [m.id]: e.target.value }); setError(null); }} />
          </span>)}
        </fieldset>}
        {error && <p role="alert" className="m-0 text-sm text-danger-fg">{error.text}</p>}
      </form>
    </Modal>
  </>;
}
