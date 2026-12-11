import "server-only";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { notifications, userPrefs, people, orgs } from "@/db/schema";
import { isMuted } from "@/lib/domain/notify";
import type { NotifyKind } from "@/lib/domain/enums";
import { renderEmail } from "@/lib/email/render";
import { sendEmail } from "@/lib/email/send";
import { APP_NAME } from "@/lib/config";
import { appUrl } from "./tokens";

export const MUTE_KEY = "notify.muted";
/** A person's own time zone for reminders (empty: the organisation's). */
export const TZ_KEY = "notify.timeZone";

/** Muted triggers per person (user_prefs `notify.muted`). */
async function mutedOf(orgId: string, personIds: string[]) {
  if (!personIds.length) return new Map<string, string[]>();
  const rows = await db.select().from(userPrefs).where(and(eq(userPrefs.orgId, orgId), eq(userPrefs.key, MUTE_KEY), inArray(userPrefs.personId, personIds)));
  return new Map(rows.map((r) => [r.personId, Array.isArray(r.value) ? (r.value as string[]) : []]));
}

/**
 * Put a notification in each person's inbox, unless they muted the trigger. Never notifies the actor themself.
 * Returns who was notified. Errors are logged, never thrown: the write that caused it has already happened.
 */
export async function notify(orgId: string, personIds: (string | null | undefined)[], kind: NotifyKind, n: { title: string; body?: string; link: string }, actorId?: string) {
  try {
    const ids = [...new Set(personIds.filter((x): x is string => !!x && x !== actorId))];
    const muted = await mutedOf(orgId, ids);
    const to = ids.filter((id) => !isMuted(kind, muted.get(id) ?? []));
    if (to.length) await db.insert(notifications).values(to.map((personId) => ({ orgId, personId, kind, title: n.title, body: n.body ?? "", link: n.link, createdBy: actorId ?? null })));
    return to;
  } catch (e) {
    console.error("[notify] failed", e);
    return [];
  }
}

/** Also email the reminder (not in the demo organisation, and not when muted: callers pass the ids `notify` returned). */
export async function emailReminder(orgId: string, personIds: string[], t: Record<string, string>, kind: "checkinDue" | "checkinMissed" | "teamMissed" | "digest", vars: Record<string, string | number>, path: string) {
  const [org] = await db.select().from(orgs).where(eq(orgs.id, orgId));
  if (!org || org.isDemo || !personIds.length) return 0;
  const ps = await db.select().from(people).where(and(eq(people.orgId, orgId), inArray(people.id, personIds)));
  let n = 0;
  for (const p of ps) {
    try {
      const m = renderEmail(t, kind, { name: p.name, ...vars }, `${await appUrl()}/${org.slug}/${path}`, APP_NAME);
      await sendEmail({ to: p.email, toName: p.name, ...m }); n++;
    } catch (e) { console.error("[email] reminder failed", e); }
  }
  return n;
}

export const unreadCount = async (orgId: string, personId: string) =>
  (await db.select({ id: notifications.id }).from(notifications).where(and(eq(notifications.orgId, orgId), eq(notifications.personId, personId), isNull(notifications.readAt)))).length;

export const inboxRows = (orgId: string, personId: string) =>
  db.select().from(notifications).where(and(eq(notifications.orgId, orgId), eq(notifications.personId, personId))).orderBy(desc(notifications.createdAt)).limit(200);
