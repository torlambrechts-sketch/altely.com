"use server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { retros, periods } from "@/db/schema";
import { getCtx } from "./context";
import { getUnits } from "./queries";
import { signUndo } from "./undoToken";
import { writeWithEvents } from "./writeWithEvents";
import { canWriteRetro } from "@/lib/domain/retro";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const Input = z.object({ worked: z.string().trim().max(1000), notWorked: z.string().trim().max(1000), change: z.string().trim().max(1000) });

/** Save a team's retrospective for a period (three answers); one per unit and period, written by its lead or an admin (F10, UF8). */
export async function saveRetro(slug: string, periodId: string, unitId: string, input: z.input<typeof Input>): Promise<Result> {
  const ctx = await getCtx(slug);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const v = Input.safeParse(input);
  if (!v.success || ![v.data.worked, v.data.notWorked, v.data.change].some(Boolean)) return { ok: false, message: t("retro.err.empty") };
  const [per] = await db.select().from(periods).where(and(eq(periods.orgId, ctx.org.id), eq(periods.id, z.string().min(1).max(64).parse(periodId))));
  const units = await getUnits(ctx.org.id);
  const unit = units.find((u) => u.id === unitId);
  if (!per || !unit) return { ok: false, message: t("checkin.err.notFound") };
  if (per.state === "next" || !canWriteRetro(ctx.actor, unit.id, units)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const [old] = await db.select().from(retros).where(and(eq(retros.orgId, ctx.org.id), eq(retros.periodId, per.id), eq(retros.unitId, unit.id)));
  const values = { ...v.data, authorId: ctx.me.id };
  const ops = old
    ? await writeWithEvents.update(ctx, "retros", old.id, values, { section: "retro", unitId: unit.id })
    : (await writeWithEvents.insert(ctx, "retros", { periodId: per.id, unitId: unit.id, ...values }, { section: "retro", unitId: unit.id })).undo;
  return { ok: true, message: t("retro.toast", { team: unit.name }), undo: signUndo({ kind: "ops", ops }) };
}
