import type { Status } from "@/lib/domain/enums";

const DOT: Record<Status, string> = { on_track: "on", at_risk: "risk", off_track: "off", completed: "done", not_started: "ns" };

/** Progress bar coloured by status; `expected` draws the expected-by-now mark (F22 Overview). */
export function ProgressBar({ value, status, width = 160, onNavy = false, label, expected }: { value: number; status: Status; /** Pixels, or "full" for the whole row. */ width?: number | "full"; onNavy?: boolean; label?: string; expected?: number | null }) {
  return (
    <span className={`${width === "full" ? "block" : "inline-block"} relative h-1.5 rounded-full align-middle`} style={{ width: width === "full" ? "100%" : width, background: onNavy ? "var(--track-on-accent)" : "var(--track)" }} role="progressbar" aria-label={label ?? `${value} %`} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <span className="block h-1.5 rounded-full" style={{ width: `${value}%`, background: `var(--st-${DOT[status]}-dot)` }} />
      {expected != null && <span aria-hidden data-expected-mark={expected} className="absolute -top-1 h-3.5 w-0.5 rounded-full bg-fg" style={{ left: `${Math.min(100, Math.max(0, expected))}%` }} />}
    </span>
  );
}
