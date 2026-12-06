// Whole-plan versioning: one live snapshot; the working tables are the draft. Pure helpers.
export type Snapshot = Record<string, Record<string, unknown>[]>;

const IGNORE = new Set(["createdAt", "updatedAt", "createdBy"]);
const norm = (r: Record<string, unknown>) => JSON.stringify(Object.keys(r).filter((k) => !IGNORE.has(k)).sort().map((k) => [k, r[k] instanceof Date ? (r[k] as Date).getTime() : r[k]]));

/** Number of rows added, removed or changed between two snapshots (the whole plan, never a filtered view). */
export function countChanges(live: Snapshot, draft: Snapshot): number {
  let n = 0;
  for (const table of new Set([...Object.keys(live), ...Object.keys(draft)])) {
    const a = new Map((live[table] ?? []).map((r) => [r.id as string, norm(r)]));
    const b = new Map((draft[table] ?? []).map((r) => [r.id as string, norm(r)]));
    for (const [id, v] of b) if (a.get(id) !== v) n++;
    for (const id of a.keys()) if (!b.has(id)) n++;
  }
  return n;
}

/** Field-level differences between two rows, for the events log. */
export function diffFields(before: Record<string, unknown>, after: Record<string, unknown>): { field: string; before: unknown; after: unknown }[] {
  return Object.keys(after)
    .filter((k) => !IGNORE.has(k) && k !== "id" && JSON.stringify(before[k] ?? null) !== JSON.stringify(after[k] ?? null))
    .map((k) => ({ field: k, before: before[k] ?? null, after: after[k] }));
}
