import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { objectives, keyResults } from "@/db/schema";
import type { Ctx } from "./context";
import { getUnits } from "./queries";
import { canSeeObjective } from "@/lib/domain/visibility";

/** Whether the viewer may see this objective (or the objective of this key result): private, trash and board-viewer rules (F13). */
export async function canSee(ctx: Ctx, on: "objective" | "kr", id: string): Promise<boolean> {
  const objId = on === "objective" ? id : (await db.select({ o: keyResults.objectiveId }).from(keyResults).where(and(isNull(keyResults.deletedAt), eq(keyResults.orgId, ctx.org.id), eq(keyResults.id, id))))[0]?.o;
  if (!objId) return false;
  const [o] = await db.select().from(objectives).where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.id, objId)));
  return !!o && canSeeObjective(ctx.actor, o, await getUnits(ctx.org.id));
}

/** AC15: a link opens an objective or key result (`?open=obj:<id>` / `kr:<id>`) the person may not see: the page says access is denied. */
export async function openDenied(ctx: Ctx, open: string | undefined): Promise<boolean> {
  const m = open?.match(/^(obj|kr):(.{1,64})$/);
  if (!m) return false;
  return !(await canSee(ctx, m[1] === "obj" ? "objective" : "kr", m[2]!));
}
