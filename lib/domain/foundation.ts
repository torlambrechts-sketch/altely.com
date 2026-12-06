// Foundation journey: past baseline → horizons → summit (handover §9, company Foundation).
export type Horizon = { id: string; name: string; time: string; budget: string; focus: string; now: boolean };
export type Ambition = { label: string; base: number; current: number; target: number; baseLabel: string; currentLabel: string; targetLabel: string };

const years = (s: string) => (s.match(/\d{4}/g) ?? []).map(Number);

export function journey(horizons: Horizon[], ambition: Ambition[]) {
  const first = years(horizons[0]?.time ?? "")[0];
  const lastYears = years(horizons[horizons.length - 1]?.time ?? "");
  const way = ambition.length
    ? Math.round(ambition.reduce((s, a) => s + (a.target === a.base ? 0 : Math.min(1, Math.max(0, (a.current - a.base) / (a.target - a.base)))), 0) / ambition.length * 100)
    : 0;
  return {
    baseYear: first ? first - 1 : null,
    summitYear: lastYears[lastYears.length - 1] ?? null,
    period: first && lastYears.length ? `${first}–${lastYears[lastYears.length - 1]}` : "",
    nowIndex: Math.max(0, horizons.findIndex((h) => h.now)),
    /** Average share of the way from baseline to target across the ambition metrics. */
    wayToAmbition: way,
  };
}
