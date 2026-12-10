import "server-only";
import { and, eq, ne, lt } from "drizzle-orm";
import { db } from "@/db/client";
import { followUps } from "@/db/schema";
import type { Ctx } from "./context";
import { load, periodPick } from "./home";
import { getMemberships } from "./queries";
import { whyMine } from "@/lib/domain/followUps";

/** Follow-up page: every action and ask of the current period (`mine`: only the ones on my list), with the key results for the drawer. */
export async function followUpList(ctx: Ctx, mine: boolean) {
  const d = await load(ctx);
  const all = d.followUpRows();
  const rows = mine ? all.filter((f) => f.why) : all;
  const ids = new Set(rows.map((f) => f.krId));
  return {
    rows, krs: d.krs.filter((k) => ids.has(k.id)).map(d.row),
    teams: [...new Set(rows.flatMap((f) => [f.fromUnit ?? "", f.toUnit ?? ""]).filter(Boolean))].sort(),
    kicker: [d.per?.label, mine ? ctx.me.name : ctx.org.name].filter(Boolean).join(" · "),
    period: periodPick(d),
  };
}

/** Rail badge: my overdue follow-ups (all periods; closed periods have none open in practice). */
export async function overdueForMe(ctx: Ctx) {
  const today = new Date().toISOString().slice(0, 10);
  const [late, ms] = await Promise.all([
    db.select().from(followUps).where(and(eq(followUps.orgId, ctx.org.id), ne(followUps.status, "done"), lt(followUps.dueOn, today))),
    getMemberships(ctx.org.id, ctx.me.id),
  ]);
  const units = [...new Set([...ms.map((m) => m.unitId), ...ctx.actor.leadOf])];
  return late.filter((f) => whyMine(f, ctx.me.id, units)).length;
}
