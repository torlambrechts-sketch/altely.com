"use client";
import { useT } from "../Strings";
import { Icon } from "../Icon";
import { StatusPill } from "../StatusPill";

/** Live quality hints under a form (F8): advice, never a block. Read out politely as they change. */
export function QualityHints({ hints }: { hints: string[] }) {
  const t = useT();
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-1" data-quality-hints>
      {hints.map((h) => <p key={h} className="m-0 flex items-start gap-2 text-sm text-fg-2" data-quality-hint={h}><Icon name="sparkles" size={16} className="mt-1 shrink-0 text-accent" />{t(`quality.hint.${h}`)}</p>)}
    </div>
  );
}

const TONE = { A: "on_track", B: "on_track", C: "at_risk", D: "off_track" } as const;

/** An objective's quality grade A–D with the hints behind it. */
export function QualityGrade({ quality }: { quality: { grade: "A" | "B" | "C" | "D"; hints: { key: string; on: string | null }[] } }) {
  const t = useT();
  return (
    <span className="flex flex-col gap-1" data-quality-grade={quality.grade}>
      <span><StatusPill status={TONE[quality.grade]} label={t("quality.grade", { g: quality.grade })} /></span>
      {quality.hints.map((h, i) => <span key={i} className="text-xs text-fg-muted">{h.on ? `${h.on}: ` : ""}{t(`quality.hint.${h.key}`)}</span>)}
    </span>
  );
}

/** The live quality box on the objective form (slice 58b): grade, the checks passed (✓) and the hints still open (!). */
export function QualityBox({ grade, passed, hints }: { grade: "A" | "B" | "C" | "D"; passed: string[]; hints: string[] }) {
  const t = useT();
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-2 rounded-box bg-soft p-4" data-quality-box={grade}>
      <span className="flex items-center gap-2 text-sm font-bold text-fg">{t("quality.label")}<StatusPill status={TONE[grade]} label={t("quality.grade", { g: grade })} /></span>
      <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
        {passed.map((c) => <li key={c} className="flex items-start gap-2 text-fg-2" data-quality-pass={c}><Icon name="check" size={16} className="mt-1 shrink-0 text-accent" />{t(`quality.check.${c}`)}</li>)}
        {hints.map((h) => <li key={h} className="flex items-start gap-2 text-fg-2" data-quality-hint={h}><Icon name="alert" size={16} className="mt-1 shrink-0 text-danger-fg" />{t(`quality.hint.${h}`)}</li>)}
      </ul>
    </div>
  );
}
