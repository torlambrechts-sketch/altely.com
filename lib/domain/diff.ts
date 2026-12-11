const IGNORE = new Set(["createdAt", "updatedAt", "createdBy"]);

/** Field-level differences between two rows, for the events log. */
export function diffFields(before: Record<string, unknown>, after: Record<string, unknown>): { field: string; before: unknown; after: unknown }[] {
  return Object.keys(after)
    .filter((k) => !IGNORE.has(k) && k !== "id" && JSON.stringify(before[k] ?? null) !== JSON.stringify(after[k] ?? null))
    .map((k) => ({ field: k, before: before[k] ?? null, after: after[k] }));
}

/** The cycle settings an admin sets in Settings › OKRs › Cycle (F1, AC46), as flat dotted keys. */
export const CYCLE_SETTING_KEYS = ["checkInDay", "timeZone", "terms", "thresholds", "limits", "rules"] as const;
const flatten = (v: unknown, prefix: string, out: Record<string, unknown>) => {
  if (v && typeof v === "object" && !Array.isArray(v)) for (const [k, x] of Object.entries(v)) flatten(x, prefix ? `${prefix}.${k}` : k, out);
  else out[prefix] = v;
  return out;
};
/** AC46: one change per cycle setting that differs between two versions of the organisation's settings (nested settings as dotted keys, e.g. "thresholds.risk"). */
export function settingsChanges(before: Record<string, unknown>, after: Record<string, unknown>): { field: string; before: unknown; after: unknown }[] {
  const pick = (s: Record<string, unknown>) => flatten(Object.fromEntries(CYCLE_SETTING_KEYS.filter((k) => k in s).map((k) => [k, s[k]])), "", {});
  const a = pick(before), b = pick(after);
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()
    .filter((k) => JSON.stringify(a[k] ?? null) !== JSON.stringify(b[k] ?? null))
    .map((k) => ({ field: k, before: a[k] ?? null, after: b[k] ?? null }));
}
