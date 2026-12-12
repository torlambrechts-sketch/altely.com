import "server-only";
// AC92: the daily job reminds a team's lead, once, about a help request to the team still Open after 3 working days.
import { and, eq, isNull, isNotNull } from "drizzle-orm";
import { db } from "@/db/client";
import { helpRequests, units, tasks } from "@/db/schema";
import { notify } from "./notify";
import { getStrings } from "./context";
import { needsLeadReminder } from "@/lib/domain/helpRequests";
import { fill } from "@/lib/domain/format";

export async function remindHelpRequests(now = new Date()) {
  const t = await getStrings();
  const today = now.toISOString().slice(0, 10);
  const open = await db.select({ h: helpRequests, leadId: units.leadId, team: units.name }).from(helpRequests).innerJoin(units, eq(units.id, helpRequests.toUnitId))
    .where(and(eq(helpRequests.status, "open"), isNotNull(helpRequests.toUnitId), isNull(helpRequests.remindedAt)));
  let n = 0;
  for (const { h, leadId, team } of open) {
    if (!needsLeadReminder(h, h.createdAt.toISOString().slice(0, 10), today)) continue;
    const task = h.taskId ? (await db.select({ i: tasks.initiativeId, k: tasks.keyResultId }).from(tasks).where(eq(tasks.id, h.taskId)))[0] : null;
    const init = h.initiativeId ?? task?.i ?? null, kr = h.keyResultId ?? task?.k ?? null;
    const link = init ? `strategy?tab=initiatives&open=init:${init}` : `home?tab=team&team=${h.toUnitId}&open=kr:${kr}`;
    if (leadId) await notify(h.orgId, [leadId], "ask", { title: fill(t["help.n.reminder"] ?? "", { team }), body: h.text, link });
    await db.update(helpRequests).set({ remindedAt: now }).where(eq(helpRequests.id, h.id));
    n++;
  }
  return { helpReminders: n };
}
