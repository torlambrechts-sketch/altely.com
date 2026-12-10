// Carry-over: an unfinished objective moves into the next period with its unfinished key results.
import type { PeriodState, KrDirection } from "./enums";

export type CarryKr = { id: string; title: string; ownerId: string | null; contributorIds: string[]; format: string; target: number; value: number; progress: number; sort: number; direction?: KrDirection; weight?: number };

/** Carry is offered for an objective of the current period, when a next period exists, the objective is not carried yet and the viewer may edit it. */
export const canCarry = (o: { periodState: PeriodState | null; hasNext: boolean; carried: boolean; canEdit: boolean }) =>
  (o.periodState === "current" || o.periodState === "closing") && o.hasNext && !o.carried && o.canEdit;

/** The key results that go along: the unfinished ones, each starting at its latest value with the same target. */
export const carriedKrs = (krs: CarryKr[]) =>
  krs.filter((k) => k.progress < 100).map((k) => ({ title: k.title, ownerId: k.ownerId, contributorIds: k.contributorIds, format: k.format, startValue: k.value, target: k.target, direction: k.direction ?? "increase", weight: k.weight ?? 1, sort: k.sort }));
