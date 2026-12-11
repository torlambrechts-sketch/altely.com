// Quality checker (F8, wave 1): rule-based hints while typing and a grade A–D on each objective. Hints, never blocks.

/** Verbs that make a key result read like a task (an output) rather than a result (an outcome). */
export const TASK_VERBS = ["launch", "build", "hold", "create", "implement", "run", "ship", "deliver", "write", "set up", "roll out", "organise", "organize", "start", "finish", "develop", "introduce", "complete"];

export type KrHint = "task" | "sameTarget" | "noTarget" | "alreadyMet";
export type ObjectiveHint = "short" | "long" | "noSupports" | "tooManyKrs" | "noKrs" | "tooManyObjectives" | "fewKrs" | "manyMilestones" | "allMilestones";

/** Hints for a key result's title and numbers. */
export function krHints(kr: { title: string; startValue?: number | string | null; target?: number | string | null; direction?: string }): KrHint[] {
  const out: KrHint[] = [];
  const title = kr.title.trim().toLowerCase();
  if (TASK_VERBS.some((v) => title === v || title.startsWith(`${v} `))) out.push("task");
  const t = kr.target === undefined || kr.target === null || kr.target === "" ? null : Number(kr.target);
  if (t === null || !Number.isFinite(t)) out.push("noTarget");
  else if (kr.startValue !== undefined && kr.startValue !== null && kr.startValue !== "" && Number(kr.startValue) === t) out.push("sameTarget");
  // F3: the target is already met at the start (more than, or for "decrease" less than, the target).
  else if (kr.startValue !== undefined && kr.startValue !== null && kr.startValue !== "" && Number.isFinite(Number(kr.startValue))
    && ((kr.direction ?? "increase") === "increase" ? Number(kr.startValue) > t : kr.direction === "decrease" ? Number(kr.startValue) < t : false)) out.push("alreadyMet");
  return out;
}

/** Hints for an objective: title length, a supports link (not needed at the top), and how many key results and objectives. */
export function objectiveHints(o: { title: string; top?: boolean; supports?: string | null; krs?: number; siblings?: number; milestones?: number }, lim: { objectives: number; krsMax: number } = { objectives: 3, krsMax: 5 }): ObjectiveHint[] {
  const out: ObjectiveHint[] = [];
  const n = o.title.trim().length;
  if (n > 0 && n < 10) out.push("short");
  if (n > 120) out.push("long");
  if (!o.top && !o.supports) out.push("noSupports");
  if (o.krs !== undefined && o.krs > lim.krsMax) out.push("tooManyKrs");
  if (o.krs === 0) out.push("noKrs");
  // F3/F8: 2–5 key results; at most one milestone; not all milestones (then it is a project plan, not outcomes).
  if (o.krs === 1) out.push("fewKrs");
  if (o.milestones !== undefined && o.krs !== undefined && o.krs > 0 && o.milestones === o.krs) out.push("allMilestones");
  else if (o.milestones !== undefined && o.milestones > 1) out.push("manyMilestones");
  if (o.siblings !== undefined && o.siblings > lim.objectives) out.push("tooManyObjectives");
  return out;
}

/** Grade of an objective with its key results' hints: A none, B one, C two or three, D four or more. */
export const grade = (issues: number): "A" | "B" | "C" | "D" => (issues === 0 ? "A" : issues === 1 ? "B" : issues <= 3 ? "C" : "D");

export type ObjectiveCheck = "clear" | "supports" | "krs";

/**
 * The live quality box on the objective form (slice 58b): the checks passed (✓), the hints still open (!) and the grade
 * they give. Same grade A–D as everywhere else.
 */
export function objectiveChecks(o: { title: string; top?: boolean; supports?: string | null; krs: number; milestones?: number }) {
  const hints = objectiveHints(o);
  const passed: ObjectiveCheck[] = [];
  if (o.title.trim().length >= 10 && !hints.includes("long")) passed.push("clear");
  if (!hints.includes("noSupports")) passed.push("supports");
  if (o.krs >= 2 && !hints.includes("tooManyKrs")) passed.push("krs");
  return { passed, hints, grade: grade(hints.length) };
}
