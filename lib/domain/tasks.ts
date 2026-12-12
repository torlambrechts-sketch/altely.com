// Tasks (F19): the light work items under an initiative, or under a key result for small actions.
// Statuses, counts for initiatives (calculated, never typed in), grouping for the Tasks tab and the Show switch levels.
import type { Actor } from "./permissions";

export const TASK_STATUSES = ["todo", "doing", "blocked", "done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
/** The Tasks tab order (w-side-initiative-tasks): what needs help first, done last. */
export const TASK_GROUPS: TaskStatus[] = ["blocked", "doing", "todo", "done"];

export type TaskLike = { status: TaskStatus; initiativeId?: string | null; keyResultId?: string | null; dueOn?: string | null };

/** AC57: a task has exactly one parent, an initiative or a key result. */
export const oneParent = (t: { initiativeId?: string | null; keyResultId?: string | null }) => !!t.initiativeId !== !!t.keyResultId;

/** AC58: an initiative's counts, calculated from its tasks. Open = not done (blocked ones included). */
export function taskCounts(ts: TaskLike[]): { open: number; done: number; blocked: number; total: number } {
  const done = ts.filter((t) => t.status === "done").length;
  return { open: ts.length - done, done, blocked: ts.filter((t) => t.status === "blocked").length, total: ts.length };
}

/** Blocked needs a reason (a help request comes with slice 62). Null = fine, else the string key. */
export function taskStatusError(status: TaskStatus, reason: string): string | null {
  return status === "blocked" && reason.trim().length < 3 ? "task.err.reason" : null;
}

/** The default due date of a quick-added task: a week from today (YYYY-MM-DD). */
export const defaultDue = (today: string) => new Date(Date.parse(`${today}T00:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10);

/** Overdue: not done and due before today. */
export const taskOverdue = (t: TaskLike, today: string) => t.status !== "done" && !!t.dueOn && t.dueOn < today;

/**
 * Who changes a task: its owner, or whoever manages its parent (the initiative's managers, the key result's editors).
 * Read-only people (board viewers, commenters) never do.
 */
export const canEditTask = (a: Actor, t: { ownerId: string | null }, managesParent: boolean) => !a.viewer && !a.commenter && (managesParent || (!!t.ownerId && t.ownerId === a.personId));
/** Adding a task: anyone who can change things and see the parent (AC57). */
export const canAddTask = (a: Actor) => !a.viewer && !a.commenter;

/** Joining a task as a collaborator (F19 Work together): anyone with access who is not read-only. */
export const canJoinTask = (a: Actor) => !a.viewer && !a.commenter;

/** Levels of the Show switch (F19, AC59) and each page's default. */
export const LEVELS = ["objectives", "krs", "initiatives", "tasks"] as const;
export type Level = (typeof LEVELS)[number];
export const PAGE_LEVELS: Record<string, Level[]> = { execution: ["objectives", "krs"], "strategy.company": ["objectives", "krs"], teamOkrs: ["objectives", "krs"], teamWork: ["initiatives", "tasks"], "strategy.initiatives": ["initiatives"], planning: ["objectives", "krs"], close: ["objectives", "krs"] };
/** Levels a page offers in its Show switch (pages keep their purpose); every level unless listed. */
export const PAGE_OFFERS: Record<string, Level[]> = { "strategy.initiatives": ["initiatives", "tasks"] };

/** The levels saved for a page: only known ones, at least one; else the page default. */
export function levelsOf(saved: unknown, page: string): Level[] {
  const def = PAGE_LEVELS[page] ?? ["objectives", "krs"];
  if (!Array.isArray(saved)) return def;
  const ok = (PAGE_OFFERS[page] ?? LEVELS).filter((l) => saved.includes(l));
  return ok.length ? ok : def;
}

/** Levels next to each other nest as a tree; a lower level without its parent lists flat, with what it belongs to (AC59). */
export const nests = (levels: Level[], child: Level) => {
  const i = LEVELS.indexOf(child);
  return i > 0 && levels.includes(LEVELS[i - 1]!);
};
