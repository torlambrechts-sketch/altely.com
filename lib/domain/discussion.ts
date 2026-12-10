// Discussion and recognition (F18): mentions, threads, reactions and kudos. Pure functions.
import type { CommentKind } from "./enums";

/** People mentioned as "@Name" (names as shown, e.g. "@Paul W."), each once. */
export function mentions(body: string, people: { id: string; name: string }[]): string[] {
  const hits = people.filter((p) => body.toLowerCase().includes(`@${p.name.toLowerCase()}`));
  return [...new Set(hits.map((p) => p.id))];
}

type C = { id: string; parentId: string | null; kind: CommentKind; createdAt: Date; resolvedAt: Date | null };
/** Threads: top-level comments and kudos (oldest first), each with its replies. Reactions are not threads. */
export function threads<T extends C>(cs: T[]): (T & { replies: T[] })[] {
  const byTime = [...cs].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  return byTime.filter((c) => !c.parentId && c.kind !== "reaction").map((c) => ({ ...c, replies: byTime.filter((r) => r.parentId === c.id) }));
}

/** Reaction counts per emoji, and whether I reacted. */
export function reactionCounts(cs: { kind: CommentKind; body: string; authorId: string | null }[], me: string) {
  const m = new Map<string, { n: number; mine: boolean }>();
  for (const c of cs.filter((x) => x.kind === "reaction")) {
    const r = m.get(c.body) ?? { n: 0, mine: false };
    m.set(c.body, { n: r.n + 1, mine: r.mine || c.authorId === me });
  }
  return m;
}

/** Kudos are for key results that reached their target. */
export const canKudos = (progress: number) => progress >= 100;
