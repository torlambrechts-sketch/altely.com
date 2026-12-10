// Quality checker (F8, wave 1): rule-based hints while typing and a grade A–D on each objective. Hints, never blocks.

/** Verbs that make a key result read like a task (an output) rather than a result (an outcome). */
export const TASK_VERBS = ["launch", "build", "hold", "create", "implement", "run", "ship", "deliver", "write", "set up", "roll out", "organise", "organize", "start", "finish", "develop", "introduce", "complete"];

export type KrHint = "task" | "sameTarget" | "noTarget";
export type ObjectiveHint = "short" | "long" | "noSupports" | "tooManyKrs" | "noKrs" | "tooManyObjectives";

/** Hints for a key result's title and numbers. */
export function krHints(kr: { title: string; startValue?: number | string | null; target?: number | string | null }): KrHint[] {
  const out: KrHint[] = [];
  const title = kr.title.trim().toLowerCase();
  if (TASK_VERBS.some((v) => title === v || title.startsWith(`${v} `))) out.push("task");
  const t = kr.target === undefined || kr.target === null || kr.target === "" ? null : Number(kr.target);
  if (t === null || !Number.isFinite(t)) out.push("noTarget");
  else if (kr.startValue !== undefined && kr.startValue !== null && kr.startValue !== "" && Number(kr.startValue) === t) out.push("sameTarget");
  return out;
}

/** Hints for an objective: title length, a supports link (not needed at the top), and how many key results and objectives. */
export function objectiveHints(o: { title: string; top?: boolean; supports?: string | null; krs?: number; siblings?: number }): ObjectiveHint[] {
  const out: ObjectiveHint[] = [];
  const n = o.title.trim().length;
  if (n > 0 && n < 10) out.push("short");
  if (n > 120) out.push("long");
  if (!o.top && !o.supports) out.push("noSupports");
  if (o.krs !== undefined && o.krs > 5) out.push("tooManyKrs");
  if (o.krs === 0) out.push("noKrs");
  if (o.siblings !== undefined && o.siblings > 3) out.push("tooManyObjectives");
  return out;
}

/** Grade of an objective with its key results' hints: A none, B one, C two or three, D four or more. */
export const grade = (issues: number): "A" | "B" | "C" | "D" => (issues === 0 ? "A" : issues === 1 ? "B" : issues <= 3 ? "C" : "D");
