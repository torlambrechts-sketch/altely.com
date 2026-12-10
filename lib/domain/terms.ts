// Terminology (F19): an organisation may call objectives "goals" and key results "results" or "measures". Applied to the UI text.
export const OBJECTIVE_TERMS = ["Objective", "Goal"] as const;
export const KR_TERMS = ["Key result", "Result", "Measure"] as const;

const swap = (s: string, from: string, to: string) => {
  const cap = (x: string) => x[0]!.toUpperCase() + x.slice(1);
  const pairs: [string, string][] = [[`${from}s`, `${to}s`], [from, to]];
  let out = s;
  for (const [a, b] of pairs) {
    out = out.replace(new RegExp(`\\b${cap(a)}\\b`, "g"), cap(b)).replace(new RegExp(`\\b${a.toLowerCase()}\\b`, "g"), b.toLowerCase());
  }
  return out;
};

/** UI text with the organisation's words; the default words return the same object. */
export function applyTerms(t: Record<string, string>, terms?: { objective?: string; keyResult?: string } | null): Record<string, string> {
  const o = terms?.objective && terms.objective !== "Objective" ? terms.objective : null;
  const k = terms?.keyResult && terms.keyResult !== "Key result" ? terms.keyResult : null;
  if (!o && !k) return t;
  const out: Record<string, string> = {};
  for (const [key, v] of Object.entries(t)) { let s = v; if (k) s = swap(s, "key result", k); if (o) s = swap(s, "objective", o); out[key] = s; }
  return out;
}
