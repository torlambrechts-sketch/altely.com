// Suggested edits (F2, AC21): who may suggest, who decides, and what a suggestion may say.
import type { Actor } from "./permissions";

/** Anyone who sees the item but cannot edit it (and does not own it) may suggest; not board viewers, who are read-only. */
export const canSuggest = (a: Actor, canEdit: boolean, isOwner = false) => !canEdit && !isOwner && !a.viewer;
/** Whoever may edit the item decides, and so does the item's owner: the person told about the suggestion (AC21). */
export const canDecide = (canEdit: boolean, isOwner = false) => canEdit || isOwner;
/** A suggested title: 1–120 characters and different from the current one. */
export function suggestionError(current: string, value: string): string | null {
  const v = value.trim();
  if (!v || v.length > 120) return "suggest.err.title";
  if (v === current.trim()) return "suggest.err.same";
  return null;
}

/** A suggested target (spec v17 Discussion tab): a number, different from the current target and valid for the key result's direction. */
export function targetSuggestionError(current: number, value: string, valid: (n: number) => string | null): string | null {
  const n = Number(value.trim().replace(",", "."));
  if (!value.trim() || !Number.isFinite(n)) return "okrEdit.err.target";
  if (n === current) return "suggest.err.sameTarget";
  return valid(n);
}
