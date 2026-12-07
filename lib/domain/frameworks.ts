// Settings › Frameworks and Compare frameworks: pure rules for the six framework packs. No database, no React.
// Mockups: reference/mockups/frameworks (FW01–FW06 small and large, FW00 table, FWC3 rhythm, FWC4 data flow, FWC7 wheel).

export type Level = "ambition" | "pillar" | "obj" | "kr" | "ini" | "task";
export type LevelOrKpi = Level | "kpi";
export const LEVELS: Level[] = ["ambition", "pillar", "obj", "kr", "ini", "task"];
export const ALL_LEVELS: LevelOrKpi[] = [...LEVELS, "kpi"];
export type Cadence = "Daily" | "Weekly" | "Monthly" | "Quarterly";
export const CADENCES: Cadence[] = ["Daily", "Weekly", "Monthly", "Quarterly"];

export type FwMeeting = { name: string; cadence: Cadence; minutes: number; agenda: { title: string; minutes: number }[] };

/** One framework pack as the pages use it (a row of framework_packs). */
export type FwPack = {
  key: string; name: string; tag: string; description: string;
  levels: Record<string, [string, string]>;
  hide: string[]; grouping: "pillar" | "perspective"; cadence: Cadence;
  rhythm: FwMeeting[]; extras: string[];
  bestFor: string; foundation: string; afterApply: string; summary: string; unique: string[];
};

/** How many items the org has at each level (the numbers under each level, and the band heights in Data flow). */
export type LevelCounts = Record<LevelOrKpi, number>;

/** Views on Compare frameworks (?view=). */
export const COMPARE_VIEWS = ["table", "wheel", "rhythm", "flow"] as const;
export type CompareView = (typeof COMPARE_VIEWS)[number];

/** Betelos is the reference every other framework is compared with. */
export const BASE_KEY = "betelos";

/** Balanced Scorecard always has four perspectives; their names are ui_strings fw.persp.1–4. */
export const PERSPECTIVE_COUNT = 4;

export const name = (p: FwPack, l: LevelOrKpi, plural = false) => p.levels[l]?.[plural ? 1 : 0] ?? "";
export const isHidden = (p: FwPack, l: LevelOrKpi) => p.hide.includes(l);
export const visibleLevels = (p: FwPack) => LEVELS.filter((l) => !isHidden(p, l));

/** A level differs from Betelos when its name changes, or (pillar) when it groups by perspective instead. */
export function isRenamed(p: FwPack, base: FwPack, l: LevelOrKpi) {
  if (l === "pillar" && p.grouping !== base.grouping) return true;
  return name(p, l) !== name(base, l);
}
export const renamedCount = (p: FwPack, base: FwPack) => ALL_LEVELS.filter((l) => name(p, l) !== name(base, l)).length;

/** Meetings in a month: daily ≈ 21 working days, weekly ≈ 4.33, quarterly ⅓. */
export const PER_MONTH: Record<Cadence, number> = { Daily: 21, Weekly: 52 / 12, Monthly: 1, Quarterly: 1 / 3 };
export const hoursPerMonth = (p: FwPack) => p.rhythm.reduce((s, m) => s + (m.minutes * PER_MONTH[m.cadence]) / 60, 0);

/** Where each level's items land after applying (Data flow). Nothing is deleted. `to` is the new level name (for folded and regrouped: the group it goes into); the page words it. */
export type Landing = { level: LevelOrKpi; from: string; count: number; to: string; kind: "same" | "renamed" | "tags" | "folded" | "regrouped" };
export function landings(p: FwPack, base: FwPack, counts: LevelCounts): Landing[] {
  return ALL_LEVELS.map((l) => {
    const from = name(base, l), count = counts[l];
    if (isHidden(p, l)) return { level: l, from, count, to: l === "obj" ? name(p, "pillar", true) : "", kind: l === "obj" ? "folded" : "tags" };
    if (l === "pillar" && p.grouping === "perspective") return { level: l, from, count, to: name(p, "pillar", true), kind: "regrouped" };
    return { level: l, from, count, to: name(p, l), kind: name(p, l) === from ? "same" : "renamed" };
  });
}
/** Items someone must look at after applying: hidden levels, plus objectives to map when grouping by perspective. */
export const itemsToReview = (p: FwPack, counts: LevelCounts) =>
  p.hide.reduce((s, l) => s + (counts[l as LevelOrKpi] ?? 0), 0) + (p.grouping === "perspective" ? counts.obj : 0);

/** Rhythm wheel: one marker per meeting plus the scorecard, placed on the ring for its cadence. */
export type RhythmMark = { cadence: Cadence; label: string; minutes: number; kind: "meeting" | "scorecard" };
export function rhythmMarks(p: FwPack): RhythmMark[] {
  return [...p.rhythm.map((m) => ({ cadence: m.cadence, label: m.name, minutes: m.minutes, kind: "meeting" as const })), { cadence: p.cadence, label: name(p, "kpi"), minutes: 0, kind: "scorecard" as const }];
}

/** Table rows for "Differences at a glance": value per framework and whether it is the same as Betelos (shown grey). Words come from `t` (ui_strings fwc.v.*). */
export type DiffRow = { key: string; values: { text: string; same: boolean }[] };
export type Tr = (key: string, vars?: Record<string, string | number>) => string;
export function differences(packs: FwPack[], base: FwPack, counts: LevelCounts, t: Tr): DiffRow[] {
  const plural = (p: FwPack, l: LevelOrKpi) => name(p, l, true);
  const group = (p: FwPack) => p.grouping === "perspective" ? t("fwc.v.perspectives", { n: PERSPECTIVE_COUNT }) : isHidden(p, "pillar") ? t("fwc.v.tagsOnly") : `${plural(p, "pillar")} (${counts.pillar})`;
  const row = (key: string, f: (p: FwPack) => string, compare = true) => ({ key, values: packs.map((p) => ({ text: f(p), same: compare && f(p) === f(base) })) });
  return [
    row("bestFor", (p) => p.bestFor, false),
    row("levels", (p) => t("fwc.v.levels", { n: visibleLevels(p).length, of: LEVELS.length })),
    row("hidden", (p) => p.hide.map((l) => name(p, l as Level)).join(", ") || t("fwc.v.nothing")),
    row("grouping", group),
    row("progress", (p) => plural(p, "kr")),
    row("scorecard", (p) => `${t(`fwc.cad.${p.cadence}`)} · ${plural(p, "kpi")}`),
    row("meetings", (p) => p.rhythm.map((m) => m.name).join(", ") || t("fwc.v.none")),
    row("foundation", (p) => p.foundation || "—"),
    row("after", (p) => p.afterApply || "—"),
  ];
}
