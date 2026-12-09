const TONES = {
  on_track: "on", active: "on", completed: "done", at_risk: "risk", invited: "risk", off_track: "off", inactive: "ns", not_started: "ns",
} as const;
export type PillTone = keyof typeof TONES;

/** Status chip. Colour comes from the status; the label is passed in. */
export function StatusPill({ status, label, dot = false }: { status: PillTone; label: string; dot?: boolean }) {
  const k = TONES[status];
  return (
    <span
      className="inline-flex items-center gap-2 rounded-full px-3 py-0.5 text-sm font-semibold whitespace-nowrap"
      style={{ background: `var(--st-${k}-bg)`, color: `var(--st-${k}-tx)` }}
    >
      {dot && <i className="h-2 w-2 rounded-full" style={{ background: `var(--st-${k}-dot)` }} />}
      {label}
    </span>
  );
}
