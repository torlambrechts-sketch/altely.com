import "server-only";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { orgs, objectives, keyResults, checkIns, units } from "@/db/schema";
import { getStrings } from "./context";
import { getPeriods } from "./periods";
import { notify, emailReminder } from "./notify";
import { dueReminders, missedReminders, isWeekday } from "@/lib/domain/notify";
import { checkInDayOf, missedDayOf } from "@/lib/domain/cycle";
import { weekOf, type Kr, type CheckIn } from "@/lib/domain/okr";
import { fill } from "@/lib/domain/format";

/**
 * The daily reminder job (F12). On the org's check-in day (Friday unless set in Settings › OKRs › Cycle): "check-in due" to owners with key results not checked in this week.
 * The next working day: "check-in missed" to owners who missed last week; after two misses in a row, the unit's lead is told.
 * In-app always; email too, except in the demo organisation. Weekends: nothing. `day` (0–6) overrides today for tests.
 */
export async function runReminders(now = new Date(), day = now.getUTCDay()) {
  if (!isWeekday(day)) return { day, sent: 0 };
  const t = await getStrings();
  const tr = (k: string, v?: Record<string, string | number>) => fill(t[k] ?? k, v);
  const week = weekOf(now);
  let sent = 0;
  for (const org of await db.select().from(orgs)) {
    const due = checkInDayOf(org.settings);
    if (day !== due && day !== missedDayOf(due)) continue;
    const cur = (await getPeriods(org.id)).find((p) => p.state === "current");
    if (!cur) continue;
    const objs = await db.select({ id: objectives.id }).from(objectives).where(and(eq(objectives.orgId, org.id), eq(objectives.periodId, cur.id), isNull(objectives.deletedAt)));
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
    }
  }
  return { day, sent };
}
