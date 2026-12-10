// Shared key results (F3, AC22): teams own shares of one key result, check in their share, and the owner sees the roll-up and the confidence spread.
export type ShareLatest = { value: number | null; confidence: number | null };

/** The key result's value: the sum of each share's latest value (shares without a check-in count as their start, 0). */
export const rollUp = (shares: ShareLatest[]) => shares.reduce((a, s) => a + (s.value ?? 0), 0);

/** Lowest and highest latest confidence across shares (never averaged); null without any. */
export function spread(shares: ShareLatest[]) {
  const c = shares.map((s) => s.confidence).filter((x): x is number => x != null);
  return c.length ? { low: Math.min(...c), high: Math.max(...c) } : null;
}

/** Who checks in a share: members and leads of the share's team, the key result's owner, and admins. */
export const canCheckInShare = (a: { personId: string; isAdmin: boolean; leadOf: string[] }, share: { unitId: string }, krOwnerId: string | null, memberOf: string[]) =>
  a.isAdmin || a.leadOf.includes(share.unitId) || memberOf.includes(share.unitId) || krOwnerId === a.personId;

/** Shares need distinct teams and targets above 0. Returns a strings key or null. */
export function sharesError(shares: { unitId: string; target: number }[]): string | null {
  if (new Set(shares.map((s) => s.unitId)).size !== shares.length) return "share.err.twice";
  return shares.some((s) => !(s.target > 0)) ? "share.err.target" : null;
}
