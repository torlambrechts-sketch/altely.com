const IGNORE = new Set(["createdAt", "updatedAt", "createdBy"]);

/** Field-level differences between two rows, for the events log. */
export function diffFields(before: Record<string, unknown>, after: Record<string, unknown>): { field: string; before: unknown; after: unknown }[] {
  return Object.keys(after)
    .filter((k) => !IGNORE.has(k) && k !== "id" && JSON.stringify(before[k] ?? null) !== JSON.stringify(after[k] ?? null))
    .map((k) => ({ field: k, before: before[k] ?? null, after: after[k] }));
}
