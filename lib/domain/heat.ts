// Execution › Heat map: how a team stands on a pillar, as the share of its key results on track.
export type StatusCount = { on: number; risk: number; off: number; none: number; total: number };

/** Share (0–100) of key results on track among those with a status; null when none has a check-in yet. */
export function onTrackShare(h: StatusCount): number | null {
  const rated = h.on + h.risk + h.off;
  return rated ? Math.round((h.on / rated) * 100) : null;
}

/** Add up the counts of several objectives. */
export function sumCounts(hs: StatusCount[]): StatusCount {
  return hs.reduce((a, h) => ({ on: a.on + h.on, risk: a.risk + h.risk, off: a.off + h.off, none: a.none + h.none, total: a.total + h.total }), { on: 0, risk: 0, off: 0, none: 0, total: 0 });
}
