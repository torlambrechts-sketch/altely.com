// AC26/AC31/AC41: every Execution view (Table, Kanban, Map, Heat map) offers the same filters under the same URL keys
// (f.status, f.owner, f.team), so switching views keeps them and shows the same OKRs.

export const FILTER_STATUSES = ["on_track", "at_risk", "off_track", "none"] as const;
type Who = { id: string; name: string } | null | undefined;
export type Opt = { value: string; label: string };

/** Owner and team options from the items in view, sorted by name, without duplicates. */
export function filterOptions(items: { owner?: Who; unitId?: string; unitName?: string }[]): { owners: Opt[]; teams: Opt[] } {
  const uniq = (xs: [string, string][]) => [...new Map(xs).entries()].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));
  return {
    owners: uniq(items.flatMap((x) => (x.owner ? [[x.owner.id, x.owner.name] as [string, string]] : []))),
    teams: uniq(items.flatMap((x) => (x.unitId && x.unitName ? [[x.unitId, x.unitName] as [string, string]] : []))),
  };
}

/** The filter values read from a URL (f.status, f.owner, f.team). */
export function filtersFromQuery(get: (k: string) => string | null): Record<string, string> {
  const r: Record<string, string> = {};
  for (const k of ["status", "owner", "team"]) { const v = get(`f.${k}`); if (v) r[k] = v; }
  return r;
}
