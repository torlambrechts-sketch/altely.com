import type { Status } from "@/lib/domain/enums";

const DOT: Record<Status, string> = { on_track: "on", at_risk: "risk", off_track: "off", completed: "done", not_started: "ns" };

/** Progress bar coloured by status. */
export function ProgressBar({ value, status, width = 160, onNavy = false, label }: { value: number; status: Status; width?: number; onNavy?: boolean; label?: string }) {
  return (
    <span className="inline-block h-1.5 rounded-full align-middle" style={{ width, background: onNavy ? "var(--track-on-accent)" : "var(--track)" }} role="progressbar" aria-label={label ?? `${value} %`} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <span className="block h-1.5 rounded-full" style={{ width: `${value}%`, background: `var(--st-${DOT[status]}-dot)` }} />
    </span>
  );
}
