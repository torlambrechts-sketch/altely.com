// Strategy › Organization and My strategy: unit strategy state, alignment and the pillar an objective serves. Pure functions.

export type UnitState = "published" | "in_review" | "draft" | "not_started";
/** A unit strategy's state from its foundation status (approved = published, sent = in review). */
export const unitStrategyState = (status: "none" | "draft" | "sent" | "approved" | null): UnitState =>
  status === "approved" ? "published" : status === "sent" ? "in_review" : status === "draft" ? "draft" : "not_started";

type O = { id: string; pillarId: string | null; supportsId: string | null; runTheBusiness: boolean };
/** The pillar an objective serves: its own, else the pillar of what it supports (followed up the chain). */
export function pillarOf(o: O, all: O[]): string | null {
  for (let x: O | undefined = o, n = 0; x && n < 10; x = all.find((y) => y.id === x!.supportsId), n++) if (x.pillarId) return x.pillarId;
  return null;
}
/** The company objective an objective ultimately supports (following unit → unit links), or null. */
export function companyTarget(o: O, all: O[], isCompany: (id: string) => boolean): string | null {
  for (let x: O | undefined = all.find((y) => y.id === o.supportsId), n = 0; x && n < 10; x = all.find((y) => y.id === x!.supportsId), n++) if (isCompany(x.id)) return x.id;
  return null;
}
/** Alignment of one unit: company objectives it supports, the ones it does not, and pillars covered. */
export function alignment(ours: O[], company: { id: string; pillarId: string | null }[], all: O[]) {
  const isCo = (id: string) => company.some((c) => c.id === id);
  const supported = new Set(ours.map((o) => companyTarget(o, all, isCo)).filter((x): x is string => !!x));
  const pillars = new Set(ours.filter((o) => !o.runTheBusiness).map((o) => pillarOf(o, all)).filter(Boolean));
  return { supported: [...supported], missing: company.filter((c) => !supported.has(c.id)).map((c) => c.id), pillars: [...pillars] as string[] };
}
