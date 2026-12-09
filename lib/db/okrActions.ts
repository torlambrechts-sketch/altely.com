"use server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { keyResults, krContributors, checkIns, objectives } from "@/db/schema";
import { getCtx } from "./context";
import { signUndo } from "./undoToken";
import { writeWithEvents } from "./writeWithEvents";
import { canCheckIn } from "@/lib/domain/permissions";
import { weekOf } from "@/lib/domain/okr";
import { CHECKIN_STATUSES } from "@/lib/domain/enums";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const CheckInInput = z.object({
  value: z.coerce.number().finite(),
  status: z.enum(CHECKIN_STATUSES),
  note: z.string().trim().max(280).default(""),
});

/** Check in on a key result for this week: value, status, one sentence. A second check-in in the same week replaces the first. Owner and contributors only. */
export async function checkIn(slug: string, krId: string, input: z.input<typeof CheckInInput>): Promise<Result> {
  const ctx = await getCtx(slug);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const v = CheckInInput.safeParse(input);
  if (!v.success) return { ok: false, message: t("checkin.err.invalid") };
  const [kr] = await db.select().from(keyResults).where(and(eq(keyResults.orgId, ctx.org.id), eq(keyResults.id, krId)));
  if (!kr) return { ok: false, message: t("checkin.err.notFound") };
  const contributorIds = (await db.select({ id: krContributors.personId }).from(krContributors).where(and(eq(krContributors.orgId, ctx.org.id), eq(krContributors.keyResultId, krId)))).map((c) => c.id);
  if (!canCheckIn(ctx.actor, { ownerId: kr.ownerId, contributorIds })) return { ok: false, message: t("checkin.err.notAllowed") };
  const [obj] = await db.select({ unitId: objectives.unitId }).from(objectives).where(eq(objectives.id, kr.objectiveId));
  const week = weekOf(new Date());
  const [existing] = await db.select().from(checkIns).where(and(eq(checkIns.orgId, ctx.org.id), eq(checkIns.keyResultId, krId), eq(checkIns.week, week)));
  const values = { value: v.data.value, status: v.data.status, note: v.data.note, authorId: ctx.me.id };
  const meta = { section: "check-in", unitId: obj?.unitId ?? kr.unitId };
  const ops = existing
    ? await writeWithEvents.update(ctx, "checkIns", existing.id, { ...values, createdAt: new Date() }, meta)
    : (await writeWithEvents.insert(ctx, "checkIns", { ...values, keyResultId: krId, week }, meta)).undo;
  return { ok: true, message: t("checkin.toast", { title: kr.title }), undo: signUndo({ kind: "ops", ops }) };
}
