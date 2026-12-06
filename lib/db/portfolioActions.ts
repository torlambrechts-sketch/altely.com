"use server";
import { signUndo } from "./undoToken";
import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { workspaces, allocations } from "@/db/schema";
import { getCtx } from "./context";
import { writeWithEvents, type UndoOp } from "./writeWithEvents";
import { shiftMonth } from "@/lib/domain/portfolio";
import { canEditGovernance } from "@/lib/domain/permissions";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

/** Move a workspace (dates and its allocations) by whole months. */
export async function shiftWorkspace(slug: string, id: string, by: number): Promise<Result> {
  const ctx = await getCtx(slug);
  const [w] = await db.select().from(workspaces).where(and(eq(workspaces.orgId, ctx.org.id), eq(workspaces.id, id)));
  if (!w || !canEditGovernance(ctx.actor) || ![-1, 1].includes(by)) return { ok: false, message: ctx.t["err.notAllowed"] ?? "" };
  const undo: UndoOp[] = [];
  undo.push(...(await writeWithEvents.update(ctx, "workspaces", id, { start: w.start && shiftMonth(w.start, by), end: w.end && shiftMonth(w.end, by) }, { section: "portfolio" })));
  for (const a of await db.select().from(allocations).where(eq(allocations.workspaceId, id)))
    undo.push(...(await writeWithEvents.update(ctx, "allocations", a.id, { from: shiftMonth(a.from, by), to: shiftMonth(a.to, by) }, { section: "portfolio" })));
  return { ok: true, message: fill(ctx.t[by < 0 ? "pf.toast.earlier" : "pf.toast.later"] ?? "", { name: w.name }), undo: signUndo({ kind: "ops", ops: undo }) };
}
