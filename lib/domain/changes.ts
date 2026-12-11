// Mid-cycle changes and review (F10): who approves a target change, when one is needed, stale key results and what needs attention.
import type { Actor } from "./permissions";
import { ancestors } from "./approval";

type U = { id: string; parentId: string | null };

/** Approvers of a change to a key result: admins, and leads of its unit or any unit above. */
export const canApproveChange = (a: Actor, unitId: string, units: U[]) => a.isAdmin || [unitId, ...ancestors(units, unitId)].some((id) => a.leadOf.includes(id));

/** A target change needs approval when the period is running, the person asking cannot approve it, and the org's mode (P13) covers it: committed objectives (default), all, or none. */
export const needsApproval = (o: { committed: boolean; running: boolean; approver: boolean }, mode: "committed" | "all" | "none" = "committed") =>
  mode !== "none" && (mode === "all" || o.committed) && o.running && !o.approver;

const DAY = 86_400_000;
/** No check-in for more than 14 days (or never, once the period has run two weeks). */
export function isStale(lastCheckIn: Date | null, now: Date, periodStart?: string): boolean {
  if (lastCheckIn) return now.getTime() - lastCheckIn.getTime() > 14 * DAY;
  return !!periodStart && now.getTime() - Date.parse(`${periodStart}T00:00:00Z`) > 14 * DAY;
}

export type Attention = "off" | "risk" | "stale" | "declined" | "drop" | "change";
/** Why a key result belongs on the mid-cycle review's attention list (empty = it does not). */
export function attention(k: { status: string | null; stale: boolean; riskFlag: boolean; confidenceDrop: boolean; pendingChange: boolean }): Attention[] {
  const out: Attention[] = [];
  if (k.status === "off_track") out.push("off");
  if (k.status === "at_risk") out.push("risk");
  if (k.stale) out.push("stale");
  if (k.riskFlag) out.push("declined");
  if (k.confidenceDrop) out.push("drop");
  if (k.pendingChange) out.push("change");
  return out;
}

/** F10: the key result fields a change request sets once approved (drop and add change no field). */
export function changePatch(c: { kind: string; after: number; afterText: string }): Record<string, unknown> | null {
  if (c.kind === "target") return { target: c.after };
  if (c.kind === "weight") return { weight: c.after };
  if (c.kind === "due") return { dueOn: c.afterText || null };
  if (c.kind === "owner") return { ownerId: c.afterText || null };
  return null;
}

/** F10: the guarded fields an edit changes mid-period (due date, owner, weight); with these, a committed OKR's edit becomes a change request. */
export function guardedChanges(before: { dueOn: string | null; ownerId: string | null; weight: number }, after: { dueOn: string | null; ownerId: string | null; weight: number }): ("due" | "owner" | "weight")[] {
  const out: ("due" | "owner" | "weight")[] = [];
  if ((before.dueOn ?? null) !== (after.dueOn ?? null)) out.push("due");
  if ((before.ownerId ?? null) !== (after.ownerId ?? null)) out.push("owner");
  if (before.weight !== after.weight) out.push("weight");
  return out;
}
