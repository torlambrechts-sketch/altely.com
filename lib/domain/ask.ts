// Ask Altely (spec: top bar, "search and questions"): a question or search words → the OKRs, people and pages that answer it.
// Pure rules; lib/db/ask.ts gathers the items.

export type AskStatus = "on_track" | "at_risk" | "off_track";
export type AskItem = { kind: "obj" | "kr" | "person" | "page" | "priority"; id: string; label: string; sub?: string; status?: string | null; ownerId?: string | null; checkedIn?: boolean; href: string };
export type AskIntent = { status?: AskStatus; mine?: boolean; noCheckIn?: boolean; /** "priorities": list the strategic priorities to draft from (F8). */ priorities?: boolean; words: string[] };

const STOP = new Set(["what", "whats", "which", "who", "is", "are", "show", "me", "the", "a", "an", "of", "in", "on", "our", "we", "do", "does", "list", "find", "all", "any", "key", "results", "result", "krs", "kr", "objectives", "objective", "okrs", "okr", "with", "for", "to", "and", "that", "have", "has", "this", "week", "quarter", "i", "own", "my", "mine", "track", "risk", "off", "at", "no", "not", "yet", "check", "checkin", "checked", "ins", "behind", "missing"]);

/** What a question asks: a status (off track, at risk, on track), only mine, no check-in yet; the rest are search words. */
export function askIntent(q: string): AskIntent {
  const s = q.toLowerCase().replace(/[?!.,]/g, " ");
  const status: AskStatus | undefined = /off[\s-]?track|behind/.test(s) ? "off_track" : /at[\s-]?risk/.test(s) ? "at_risk" : /on[\s-]?track/.test(s) ? "on_track" : undefined;
  const mine = /\b(my|mine|i own)\b/.test(s);
  const noCheckIn = /\b(no|not|missing)\b.*check[\s-]?in|not checked/.test(s);
  const priorities = /\b(strategic )?priorit(y|ies)\b/.test(s);
  const words = s.split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w) && !/^check-?in$/.test(w) && !(priorities && /^(strategic|priority|priorities)$/.test(w)));
  return { ...(status ? { status } : {}), ...(mine ? { mine } : {}), ...(noCheckIn ? { noCheckIn } : {}), ...(priorities ? { priorities } : {}), words };
}

/** True when the intent is a question about key results rather than a plain search. */
export const isQuestion = (i: AskIntent) => !!(i.status || i.mine || i.noCheckIn);

/** The items that answer the question, best first (title starts with the words, then contains them), at most `max`. */
export function askAnswer(items: AskItem[], i: AskIntent, meId: string, max = 12): AskItem[] {
  const hay = (x: AskItem) => `${x.label} ${x.sub ?? ""}`.toLowerCase();
  const hit = (x: AskItem) => i.words.every((w) => hay(x).includes(w));
  const pool = isQuestion(i)
    ? items.filter((x) => x.kind === "kr" && (!i.status || x.status === i.status) && (!i.mine || x.ownerId === meId) && (!i.noCheckIn || !x.checkedIn))
    : i.priorities ? items.filter((x) => x.kind === "priority")
    : i.words.length ? items : [];
  const first = i.words[0] ?? "";
  return pool.filter(hit).sort((a, b) => Number(b.label.toLowerCase().startsWith(first)) - Number(a.label.toLowerCase().startsWith(first))).slice(0, max);
}
