// Inbox (prototype inboxItems, vInbox): kinds, areas, unread and day groups.

export const INBOX_KINDS = ["mention", "reply", "follow", "assigned", "action", "vote"] as const;
export type InboxKind = (typeof INBOX_KINDS)[number];
/** Kinds that count towards the unread badge (prototype ibUnread). */
export const BADGE_KINDS: InboxKind[] = ["mention", "reply", "assigned", "vote"];
export const INBOX_AREAS = ["strategy", "kpis", "work", "meetings", "org"] as const;
export type InboxArea = (typeof INBOX_AREAS)[number];

/** Area of an item type (prototype keyArea). */
export function areaOf(type: string): InboxArea {
  if (["pillar", "objective", "key_result", "initiative"].includes(type)) return "strategy";
  if (type === "kpi") return "kpis";
  if (["task", "workspace", "sprint"].includes(type)) return "work";
  if (["meeting", "decision", "action"].includes(type)) return "meetings";
  return "org";
}

/** How a comment reaches me (prototype): mentioned → mention; a reply in a thread I started or replied to → reply; a thread I follow → follow. */
export function commentKind(c: { authorId: string | null; mentions: string[]; threadAuthors: string[]; targetFollowed: boolean }, me: string): InboxKind | null {
  if (c.authorId === me) return null;
  if (c.mentions.includes(me)) return "mention";
  if (c.threadAuthors.includes(me)) return "reply";
  if (c.targetFollowed) return "follow";
  return null;
}

export type DayGroup = "today" | "yesterday" | "week" | "upcoming" | "earlier";
/** Day group of a date relative to today (prototype vInbox By day). */
export function dayGroup(at: string, today: string): DayGroup {
  const d = at.slice(0, 10);
  if (!d) return "earlier";
  if (d === today) return "today";
  if (d > today) return "upcoming";
  const days = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${d}T00:00:00Z`)) / 86_400_000);
  return days === 1 ? "yesterday" : days < 7 ? "week" : "earlier";
}
export const DAY_GROUPS: DayGroup[] = ["today", "yesterday", "week", "upcoming", "earlier"];
