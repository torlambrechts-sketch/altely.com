"use server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { kpis } from "@/db/schema";
import { signUndo } from "./undoToken";
import { getCtx } from "./context";
import { writeWithEvents } from "./writeWithEvents";
import { canEditStrategy } from "@/lib/domain/permissions";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const KpiPatch = z.object({ name: z.string().trim().min(1), value: z.coerce.number(), target: z.coerce.number(), ownerId: z.string().nullable(), objectiveId: z.string().nullable() }).partial();

/** Strategy › Builder (cascading sheet): edit a KPI in place or link it to an objective. */
export async function saveKpi(slug: string, kpiId: string, patch: z.input<typeof KpiPatch>): Promise<Result> {
  const ctx = await getCtx(slug);
  const [k] = await db.select().from(kpis).where(and(eq(kpis.orgId, ctx.org.id), eq(kpis.id, kpiId)));
  if (!k || !canEditStrategy(ctx.actor)) return { ok: false, message: ctx.t["err.notAllowed"] ?? "" };
  const v = KpiPatch.safeParse(patch);
  if (!v.success) return { ok: false, message: ctx.t["err.invalid"] ?? "" };
  const ops = await writeWithEvents.update(ctx, "kpis", kpiId, v.data, { section: "kpis" });
  return { ok: true, message: fill(ctx.t["plan.toast.saved"] ?? "", { name: v.data.name ?? k.name }), undo: signUndo({ kind: "ops", ops }) };
}
