// Strategy › Company OKRs views (F22, AC94–AC101): which view opens, the Display defaults, the Columns chain, the week's brief and the map colours.
import { LEVELS, type Level } from "./tasks";

export const COMPANY_VIEWS = ["overview", "rows", "cards", "columns", "map"] as const;
export type CompanyView = (typeof COMPANY_VIEWS)[number];

/** AC94: the link's view first, then the person's last view, else Overview. */
export function pickView(asked: string | undefined, saved: unknown): CompanyView {
  const ok = (v: unknown): v is CompanyView => typeof v === "string" && (COMPANY_VIEWS as readonly string[]).includes(v);
  return ok(asked) ? asked : ok(saved) ? saved : "overview";
}

/** Show levels from the link (?show=objectives,krs): only known levels, in order; null when absent or empty. */
export function levelsFromLink(v: string | undefined | null): Level[] | null {
  if (!v) return null;
  const on = new Set(v.split(","));
  const out = LEVELS.filter((l) => on.has(l));
  return out.length ? out : null;
}

export const DISPLAY_GROUPS = ["pillar", "team", "owner", "status", "none"] as const;
export const DISPLAY_SORTS = ["status", "progress", "due", "title"] as const;
export const DISPLAY_FIELDS = ["progress", "status", "confidence", "people", "last", "help", "team", "tags"] as const;
/** Open levels: which rows start open (all, objectives only = objectives closed, down to key results = key results closed). */
export const DISPLAY_OPEN = ["all", "objectives", "krs"] as const;
export type Display = { group: (typeof DISPLAY_GROUPS)[number]; sort: (typeof DISPLAY_SORTS)[number]; fields: (typeof DISPLAY_FIELDS)[number][]; open: (typeof DISPLAY_OPEN)[number] };
export const DISPLAY_DEFAULT: Display = { group: "pillar", sort: "status", fields: ["progress", "status", "confidence", "people", "last", "help"], open: "all" };

/** AC97: a saved or linked Display, field by field; anything unknown falls back to the page default. */
export function displayOf(saved: unknown, link: Partial<Record<"group" | "sort" | "fields" | "expand", string | null>> = {}): Display {
  const s = (saved && typeof saved === "object" ? saved : {}) as Record<string, unknown>;
  const one = <T extends string>(list: readonly T[], ...vs: unknown[]) => (vs.find((v) => typeof v === "string" && (list as readonly string[]).includes(v)) as T | undefined);
  const fieldsRaw = link.fields != null ? link.fields.split(",") : Array.isArray(s.fields) ? s.fields : null;
  return {
    group: one(DISPLAY_GROUPS, link.group, s.group) ?? DISPLAY_DEFAULT.group,
    sort: one(DISPLAY_SORTS, link.sort, s.sort) ?? DISPLAY_DEFAULT.sort,
    fields: fieldsRaw ? DISPLAY_FIELDS.filter((f) => fieldsRaw.includes(f)) : DISPLAY_DEFAULT.fields,
    open: one(DISPLAY_OPEN, link.expand, s.open) ?? DISPLAY_DEFAULT.open,
  };
}

/** Which tree depth starts closed for an Open levels choice (0 = objective rows); null = everything open. */
export function closedDepth(open: Display["open"], levels: readonly Level[]): Level | null {
  if (open === "objectives") return levels.includes("objectives") ? "objectives" : null;
  if (open === "krs") return levels.includes("krs") ? "krs" : null;
  return null;
}

/** AC96: what a closed row holds, e.g. "2 initiatives · 7 tasks" (only the levels shown below it). */
export function holds(counts: Partial<Record<Level, number>>, t: (k: string, v?: Record<string, number>) => string): string {
  return (["krs", "initiatives", "tasks"] as const).filter((l) => counts[l]).map((l) => t(counts[l] === 1 ? `holds.${l}1` : `holds.${l}N`, { n: counts[l]! })).join(" · ");
}

export const START_WITH = ["pillar", "objective", "team", "kr", "initiative", "owner"] as const;
export type StartWith = (typeof START_WITH)[number];
export type ColumnKind = "pillar" | "team" | "owner" | "objective" | "kr" | "initiative" | "task";
const CHAINS: Record<StartWith, ColumnKind[]> = {
  pillar: ["pillar", "objective", "kr", "initiative", "task"],
  objective: ["objective", "kr", "initiative", "task"],
  team: ["team", "objective", "kr", "initiative", "task"],
  kr: ["kr", "initiative", "task"],
  initiative: ["initiative", "task"],
  owner: ["owner", "kr", "initiative", "task"],
};
const LEVEL_OF: Partial<Record<ColumnKind, Level>> = { objective: "objectives", kr: "krs", initiative: "initiatives", task: "tasks" };

/** AC99: the columns for a start; levels unticked in Show are skipped (the start column always shows). */
export function columnChain(start: StartWith, levels: readonly Level[]): ColumnKind[] {
  return CHAINS[start].filter((k, i) => i === 0 || !LEVEL_OF[k] || levels.includes(LEVEL_OF[k]!));
}

/** "?path=a.b.c": the selected item per column; unknown parts are dropped from the first gap on. */
export function pathOf(v: string | null | undefined): string[] { return v ? v.split(".").filter(Boolean) : []; }

/** Points against expected: progress minus where it should be by now (null when the period has no expected line). */
export function against(progress: number, expected: number | null | undefined): number | null {
  return expected == null ? null : Math.round(progress - expected);
}

type BriefKr = { title: string; status: string | null; progress: number; expectedPct?: number; checkedInThisWeek: boolean; confidenceDrop?: boolean };
/** Brief: the week in a few written lines (AC95's Overview box switch): split, the furthest behind, confidence drops and check-ins still due. */
export function weekBrief(krs: BriefKr[]): { key: string; vars: Record<string, string | number> }[] {
  const n = (s: string) => krs.filter((k) => k.status === s).length;
  const out: { key: string; vars: Record<string, string | number> }[] = [{ key: "brief.split", vars: { on: n("on_track"), risk: n("at_risk"), off: n("off_track") } }];
  const behind = krs.filter((k) => k.expectedPct != null).map((k) => ({ k, gap: k.progress - k.expectedPct! })).sort((a, b) => a.gap - b.gap)[0];
  if (behind && behind.gap < 0) out.push({ key: "brief.behind", vars: { title: behind.k.title, n: Math.round(-behind.gap) } });
  const drops = krs.filter((k) => k.confidenceDrop).length;
  if (drops) out.push({ key: drops === 1 ? "brief.drop1" : "brief.dropN", vars: { n: drops } });
  const due = krs.filter((k) => !k.checkedInThisWeek).length;
  out.push({ key: due ? "brief.due" : "brief.allIn", vars: { n: due } });
  return out;
}

/** Map Colour (AC101): status, or the confidence band (8–10 on, 5–7 at risk, 1–4 off). */
export function mapTone(by: "status" | "confidence", status: "on" | "risk" | "off" | "done" | "ns", confidence: number | null): "on" | "risk" | "off" | "done" | "ns" {
  if (by === "status") return status;
  if (confidence == null) return "ns";
  return confidence >= 8 ? "on" : confidence >= 5 ? "risk" : "off";
}

/** Change between the last two known values of a weekly series (null when fewer than two). */
export function lastChange(series: (number | null)[]): number | null {
  const known = series.filter((v): v is number => v != null);
  return known.length < 2 ? null : Math.round((known.at(-1)! - known.at(-2)!) * 10) / 10;
}
