// How the foundation's choices are doing, from the key results they are linked to (prototype ftWtpRows, ftHtw, ftGr, ftOverview).
import type { Status } from "./enums";

export type LinkedKr = { id: string; name: string; status: Status; current: number; target: number; unitLabel: string };
/** Links stored on a foundation item (`foundation_items.extra`). */
export type ItemLinks = { krIds?: string[]; ambition?: string; exclude?: boolean; limit?: number; limitDir?: "min" | "max" };

export type ChoiceStatus = "on_track" | "at_risk" | "off_track" | "respected" | "no_link";
export type ProofStatus = "proven" | "partly" | "not_proven";
export type GuardStatus = "within" | "breached" | "no_data";

const ok = (s: Status) => s === "on_track" || s === "completed";

/** Where to play: an exclusion is respected; a choice follows its linked key result (or ambition). */
export function wtpStatus(links: ItemLinks, krs: LinkedKr[]): { status: ChoiceStatus; kr: LinkedKr | null } {
  if (links.exclude) return { status: "respected", kr: null };
  const kr = krs.find((k) => links.krIds?.includes(k.id)) ?? null;
  if (kr) return { status: kr.status === "off_track" ? "off_track" : kr.status === "at_risk" ? "at_risk" : "on_track", kr };
  return { status: links.ambition ? "on_track" : "no_link", kr: null };
}

/** How we win: proven when every linked key result is on track, partly when some are. */
export function htwStatus(links: ItemLinks, krs: LinkedKr[]): { status: ProofStatus; krs: LinkedKr[] } {
  const ks = krs.filter((k) => links.krIds?.includes(k.id));
  const on = ks.filter((k) => ok(k.status)).length;
  return { status: !ks.length || !on ? "not_proven" : on === ks.length ? "proven" : "partly", krs: ks };
}

/** Guardrail: the linked key result's current value against the limit (min: at least, max: below). */
export function guardStatus(links: ItemLinks, krs: LinkedKr[]): { status: GuardStatus; kr: LinkedKr | null } {
  const kr = krs.find((k) => links.krIds?.includes(k.id)) ?? null;
  if (!kr || links.limit === undefined) return { status: "no_data", kr };
  const within = links.limitDir === "min" ? kr.current >= links.limit : kr.current < links.limit;
  return { status: within ? "within" : "breached", kr };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** Share of a horizon's time used ("Jan 2026 – Dec 2026"), 0–100. */
export function timeUsed(time: string, today: string) {
  const m = time.match(/([A-Z][a-z]{2}) (\d{4})\s*[–-]\s*([A-Z][a-z]{2}) (\d{4})/);
  if (!m) return 0;
  const from = Date.UTC(+m[2]!, MONTHS.indexOf(m[1]!), 1), to = Date.UTC(+m[4]!, MONTHS.indexOf(m[3]!) + 1, 1);
  return Math.max(0, Math.min(100, Math.round(((Date.parse(`${today}T00:00:00Z`) - from) / (to - from)) * 100)));
}

/** "a, b and c" (prototype join with a final "and"). */
export const andList = (xs: string[], and: string) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${and} ${xs[xs.length - 1]}`);
/** Lower-case the first letter unless it is an abbreviation (prototype lc). */
export const lowerFirst = (s: string) => (s && !/^[A-Z]{2}/.test(s) ? s[0]!.toLowerCase() + s.slice(1) : s);
