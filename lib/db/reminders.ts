import "server-only";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { orgs, objectives, keyResults, checkIns, units, follows, people } from "@/db/schema";
import { getStrings } from "./context";
import { getPeriods } from "./periods";
import { notify, emailReminder } from "./notify";
import { dueReminders, missedReminders, isWeekday } from "@/lib/domain/notify";
import { checkInDayOf, missedDayOf, localClock, timeZoneOf, REMINDER_HOUR } from "@/lib/domain/cycle";
import { weekOf, type Kr, type CheckIn } from "@/lib/domain/okr";
import { fill } from "@/lib/domain/format";
import { digestFor, digestLines } from "@/lib/domain/digest";

/**
 * The daily reminder job (F12). On the org's check-in day (Friday unless set in Settings › OKRs › Cycle): "check-in due" to owners with key results not checked in this week.
 * The next working day: "check-in missed" to owners who missed last week; after two misses in a row, the unit's lead is told.
 * In-app always; email too, except in the demo organisation. Weekends: nothing. `day` (0–6) overrides today for tests.
 */
export async function runReminders(now = new Date(), forceDay?: number) {
  const day = forceDay ?? now.getUTCDay();
  const t = await getStrings();
  const tr = (k: string, v?: Record<string, string | number>) => fill(t[k] ?? k, v);
  const week = weekOf(now);
  let sent = 0;
  for (const org of await db.select().from(orgs)) {
    const due = checkInDayOf(org.settings);
    // AC18: the job runs at several UTC hours; each org gets its reminders at 09:00 in its own time zone. Tests force the day.
    const local = forceDay === undefined ? localClock(now, timeZoneOf(org.settings)) : { day: forceDay, hour: REMINDER_HOUR };
    if (local.hour !== REMINDER_HOUR || !isWeekday(local.day)) continue;
    const day = local.day;
    if (day !== due && day !== missedDayOf(due)) continue;
    const cur = (await getPeriods(org.id)).find((p) => p.state === "current");
    if (!cur) continue;
    const objs = await db.select({ id: objectives.id, title: objectives.title }).from(objectives).where(and(eq(objectives.orgId, org.id), eq(objectives.periodId, cur.id), isNull(objectives.deletedAt)));
    if (!objs.length) continue;
    const krRows = await db.select().from(keyResults).where(and(eq(keyResults.orgId, org.id), inArray(keyResults.objectiveId, objs.map((o) => o.id))));
    const cis: CheckIn[] = (await db.select().from(checkIns).where(and(eq(checkIns.orgId, org.id), inArray(checkIns.keyResultId, krRows.map((k) => k.id)))))
      .map((c) => ({ ...c, createdAt: c.createdAt }));
    const krs: (Kr & { createdWeek: string })[] = krRows.map((k) => ({ ...k, contributorIds: [], createdWeek: weekOf(k.createdAt) }));
    if (day === due) {
      for (const r of dueReminders(krs, cis, week)) {
        const titles = r.krs.map((k) => k.title).join(", ");
        const to = await notify(org.id, [r.personId], "checkin_due", { title: tr("notify.due", { n: r.krs.length }), body: titles, link: "home?tab=me" });
        sent += to.length + (await emailReminder(org.id, to, t, "checkinDue", { n: r.krs.length, krs: titles }, "home?tab=me"));
      }
    } else {
      const ms = missedReminders(krs, cis, week);
      const leads = new Map((await db.select({ id: units.id, leadId: units.leadId }).from(units).where(eq(units.orgId, org.id))).map((u) => [u.id, u.leadId]));
      for (const m of ms) {
        const link = `home?tab=me&open=kr:${m.kr.id}`;
        const to = await notify(org.id, [m.kr.ownerId], "checkin_missed", { title: tr("notify.missed", { kr: m.kr.title }), link });
        sent += to.length + (await emailReminder(org.id, to, t, "checkinMissed", { kr: m.kr.title }, link));
        if (m.twice) {
          const lead = leads.get(m.kr.unitId);
          const toLead = lead && lead !== m.kr.ownerId ? await notify(org.id, [lead], "team_missed", { title: tr("notify.teamMissed", { kr: m.kr.title }), link: `home?tab=team&open=kr:${m.kr.id}` }) : [];
          sent += toLead.length + (await emailReminder(org.id, toLead, t, "teamMissed", { kr: m.kr.title }, `home?tab=team&open=kr:${m.kr.id}`));
        }
      }
      // The weekly digest (F12): own key results by status and followed objectives, to everyone who has either.
      const fs = await db.select().from(follows).where(eq(follows.orgId, org.id));
      for (const p of await db.select({ id: people.id }).from(people).where(eq(people.orgId, org.id))) {
        const followed = objs.filter((o) => fs.some((f) => f.personId === p.id && f.objectiveId === o.id));
        const d = digestFor(p.id, krs, cis, week, followed);
        if (!d) continue;
        const l = digestLines(d);
        const to = await notify(org.id, [p.id], "digest", { title: tr("notify.digest"), body: tr("notify.digestBody", { mine: l.mine, followed: l.followed }), link: "home?tab=me" });
        sent += to.length + (await emailReminder(org.id, to, t, "digest", { mine: l.mine, followed: l.followed }, "home?tab=me"));
      }
    }
  }
  return { day, sent };
}
