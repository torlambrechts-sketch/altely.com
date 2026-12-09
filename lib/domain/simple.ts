// Simple app (Home). Pure rules on key-result status, confidence and team key results.
import type { Status } from "./enums";

const ON = (s: Status) => s === "on_track" || s === "completed";

/** Counts by status; "not started" is kept apart and left out of confidence. */
export function statusCounts(statuses: Status[]) {
  return {
    on: statuses.filter(ON).length,
    risk: statuses.filter((s) => s === "at_risk").length,
    off: statuses.filter((s) => s === "off_track").length,
    none: statuses.filter((s) => s === "not_started").length,
    total: statuses.length,
  };
}

/** Net confidence: (on track − off track) / key results with a status × 100, from −100 to 100. Null when nothing has a status yet. */
export function netConfidence(statuses: Status[]): number | null {
  const c = statusCounts(statuses);
  const live = c.total - c.none;
  return live ? Math.round(((c.on - c.off) / live) * 100) : null;
}

/** Key results of a unit: those under objectives that belong to the unit (null = the company plan, for the top unit). */
export function unitKrIds(krs: { id: string; objectiveId: string }[], objectives: { id: string; unitId: string | null }[], unitId: string | null) {
  const objs = new Set(objectives.filter((o) => o.unitId === unitId).map((o) => o.id));
  return krs.filter((k) => objs.has(k.objectiveId)).map((k) => k.id);
}
