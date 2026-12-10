// Suggested edits (F2, AC21): who may suggest, who decides, and what a suggestion may say.
import type { Actor } from "./permissions";

/** Anyone who sees the item but cannot edit it may suggest (not board viewers, who are read-only). */
export const canSuggest = (a: Actor, canEdit: boolean) => !canEdit && !a.viewer;
/** Whoever may edit the item decides. */
export const canDecide = (canEdit: boolean) => canEdit;
/** A suggested title: 1–120 characters and different from the current one. */
export function suggestionError(current: string, value: string): string | null {
  const v = value.trim();
  if (!v || v.length > 120) return "suggest.err.title";
  if (v === current.trim()) return "suggest.err.same";
  return null;
}
