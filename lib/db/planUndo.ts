import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { planVersions } from "@/db/schema";
import { restorePlanSnapshot } from "@/db/snapshot";
import type { Ctx } from "./context";

/** Undo for publish/discard (other writes use writeWithEvents undo ops). */
export async function undoPlan(ctx: Ctx, u: { kind: string; version?: number; snapshot?: unknown }) {
  if (u.kind === "unpublish") {
    await db.delete(planVersions).where(and(eq(planVersions.orgId, ctx.org.id), eq(planVersions.version, u.version!)));
    const [prev] = await db.select().from(planVersions).where(and(eq(planVersions.orgId, ctx.org.id), eq(planVersions.version, u.version! - 1)));
    if (prev) await db.update(planVersions).set({ status: "live" }).where(eq(planVersions.id, prev.id));
  }
  if (u.kind === "restore-draft") await restorePlanSnapshot(db, ctx.org.id, u.snapshot as never);
}

