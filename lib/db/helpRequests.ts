import "server-only";
// Help requests (F19) for display: on a task row, an initiative's Tasks tab and the key result's Follow-up.
import { and, eq, inArray, or } from "drizzle-orm";
import { db } from "@/db/client";
import { helpRequests } from "@/db/schema";
import type { Ctx } from "./context";
import { getPeople, getUnits, getMemberships } from "./queries";
import { canAcceptHelp, canDeclineHelp, canWithdrawHelp, canFinishHelp, helpOverdue, type HelpStatus } from "@/lib/domain/helpRequests";

export type HelpRow = {
  id: string; text: string; status: HelpStatus; from: string; to: string; toTeam: boolean; helper: string | null; dueLabel: string; overdue: boolean; declineReason: string;
  canAccept: boolean; canDecline: boolean; canWithdraw: boolean; canFinish: boolean;
};

const day = (d: Date) => new Date(d).toISOString().slice(0, 10);

/** Help requests about these tasks and initiatives (withdrawn ones drop out), keyed by what they are about. */
export async function helpRowsFor(ctx: Ctx, about: { taskIds?: string[]; initiativeIds?: string[] }): Promise<Map<string, HelpRow[]>> {
  const ts = about.taskIds ?? [], is = about.initiativeIds ?? [];
  const out = new Map<string, HelpRow[]>();
  if (!ts.length && !is.length) return out;
  const conds = [ts.length ? inArray(helpRequests.taskId, ts) : undefined, is.length ? inArray(helpRequests.initiativeId, is) : undefined].filter((x) => !!x);
  const [rows, people, units, ms] = await Promise.all([
    db.select().from(helpRequests).where(and(eq(helpRequests.orgId, ctx.org.id), or(...conds))).orderBy(helpRequests.createdAt),
    getPeople(ctx.org.id), getUnits(ctx.org.id), getMemberships(ctx.org.id, ctx.me.id),
  ]);
  const mine = [...new Set([...ms.map((m) => m.unitId), ...ctx.actor.leadOf])];
  const name = (id: string | null) => people.find((p) => p.id === id)?.name ?? "";
  const today = day(new Date());
  for (const r of rows) {
    if (r.status === "withdrawn") continue;
    const key = (r.taskId ?? r.initiativeId)!;
    const row: HelpRow = {
      id: r.id, text: r.text, status: r.status, from: name(r.fromPersonId), to: r.toUnitId ? units.find((u) => u.id === r.toUnitId)?.name ?? "" : name(r.toPersonId), toTeam: !!r.toUnitId,
      helper: r.acceptedById ? name(r.acceptedById) : null,
      dueLabel: r.dueOn ? new Date(`${r.dueOn}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }) : "",
      overdue: helpOverdue(r, day(r.createdAt), today), declineReason: r.declineReason,
      canAccept: canAcceptHelp(ctx.actor, r, mine), canDecline: canDeclineHelp(ctx.actor, r, mine), canWithdraw: canWithdrawHelp(ctx.actor, r), canFinish: canFinishHelp(ctx.actor, r),
    };
    out.set(key, [...(out.get(key) ?? []), row]);
  }
  return out;
}
