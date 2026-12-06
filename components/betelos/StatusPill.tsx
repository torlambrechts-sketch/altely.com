import { cn } from "./cn";

const TONES = {
  on_track: "on", active: "on", completed: "done", at_risk: "risk", invited: "risk", off_track: "off", inactive: "ns", not_started: "ns",
} as const;
export type PillTone = keyof typeof TONES;

/** Status chip. Colour comes from the status; the label is passed in (UI text from the database). */
export function StatusPill({ status, label, dot = false, className }: { status: PillTone; label: string; dot?: boolean; className?: string }) {
  const k = TONES[status];
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 rounded-md px-2.5 py-0.5 text-[13.5px] font-semibold whitespace-nowrap", className)}
      style={{ background: `var(--st-${k}-bg)`, color: `var(--st-${k}-tx)` }}
    >
      {dot && <i className="h-2 w-2 rounded-full" style={{ background: `var(--st-${k}-dot)` }} />}
      {label}
    </span>
  );
}
