/** Presence (AC19) and the session timer (P14). */
export const HEARTBEAT_MS = 2000;
export const GONE_AFTER_MS = 10_000;
export const TARGET_RE = /^(objective|kr|session|review):[\w-]{1,64}$/;

/** Who else is here: seen in the last 10 seconds, not me, newest first. */
export const othersHere = <R extends { personId: string; seenAt: Date }>(rows: R[], me: string, now: Date) =>
  rows.filter((r) => r.personId !== me && now.getTime() - r.seenAt.getTime() < GONE_AFTER_MS).sort((a, b) => b.seenAt.getTime() - a.seenAt.getTime());

/** The session's steps and their minutes (UF11). */
export const SESSION_STEPS = [10, 15, 10, 30, 15, 5] as const;

/** Seconds left on a step timer (0 when over), as "m:ss". */
export function timeLeft(endsAt: Date | null, now: Date): { seconds: number; text: string } {
  const s = endsAt ? Math.max(0, Math.round((endsAt.getTime() - now.getTime()) / 1000)) : 0;
  return { seconds: s, text: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` };
}

/** Optimistic edits (AC20): the save is refused when the item changed after the form was opened. */
export const staleEdit = (openedAt: number | null | undefined, updatedAt: Date) => !!openedAt && updatedAt.getTime() > openedAt + 500;
