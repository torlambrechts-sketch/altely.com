"use server";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { presence, people, sessionTimers } from "@/db/schema";
import { getCtx } from "./context";
import { canSee } from "./visibility";
import { getPeriods } from "./periods";
import { signUndo } from "./undoToken";
import { writeWithEvents } from "./writeWithEvents";
import { othersHere, TARGET_RE, SESSION_STEPS } from "@/lib/domain/presence";
import { canCreateObjective } from "@/lib/domain/okrEdit";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

export type Here = { people: { id: string; name: string; initials: string; color: string }[]; timer: { step: number; endsAt: number } | null };

/** Heartbeat (AC19): I have `target` open; who else has? `leave` removes me. For a session, also the step timer. */
export async function heartbeat(slug: string, target: string, leave = false): Promise<Here> {
  const ctx = await getCtx(slug);
  const none: Here = { people: [], timer: null };
  if (!TARGET_RE.test(target)) return none;
  const [kind, id] = target.split(":") as ["objective" | "kr" | "session", string];
  if (kind !== "session" && !(await canSee(ctx, kind, id))) return none;
  const now = new Date();
  if (leave) { await db.delete(presence).where(and(eq(presence.personId, ctx.me.id), eq(presence.target, target))); return none; }
  await db.insert(presence).values({ orgId: ctx.org.id, personId: ctx.me.id, target, seenAt: now })
    .onConflictDoUpdate({ target: [presence.personId, presence.target], set: { seenAt: now } });
  const rows = othersHere(await db.select().from(presence).where(and(eq(presence.orgId, ctx.org.id), eq(presence.target, target))), ctx.me.id, now);
  const ps = rows.length ? await db.select({ id: people.id, name: people.name, initials: people.initials, color: people.color }).from(people).where(inArray(people.id, rows.map((r) => r.personId))) : [];
  let timer: Here["timer"] = null;
  if (kind === "session") {
    const next = (await getPeriods(ctx.org.id)).find((p) => p.state === "next");
    const [row] = next ? await db.select().from(sessionTimers).where(and(eq(sessionTimers.orgId, ctx.org.id), eq(sessionTimers.periodId, next.id), eq(sessionTimers.unitId, id))) : [];
    timer = row ? { step: row.step, endsAt: row.endsAt.getTime() } : null;
  }
  return { people: ps, timer };
}

/** The facilitator (a lead or admin) starts a session step; the timer runs for that step's minutes for everyone. */
export async function startStep(slug: string, unitId: string, step: number): Promise<Result> {
  const ctx = await getCtx(slug);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  if (!canCreateObjective(ctx.actor, unitId) || !Number.isInteger(step) || step < 0 || step >= SESSION_STEPS.length) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const next = (await getPeriods(ctx.org.id)).find((p) => p.state === "next");
  if (!next) return { ok: false, message: t("approval.noNext") };
  const endsAt = new Date(Date.now() + SESSION_STEPS[step]! * 60_000);
  const [row] = await db.select().from(sessionTimers).where(and(eq(sessionTimers.orgId, ctx.org.id), eq(sessionTimers.periodId, next.id), eq(sessionTimers.unitId, unitId)));
  const ops = row ? await writeWithEvents.update(ctx, "sessionTimers", row.id, { step, endsAt }, { unitId })
    : (await writeWithEvents.insert(ctx, "sessionTimers", { periodId: next.id, unitId, step, endsAt }, { unitId })).undo;
  return { ok: true, message: t("session.toast.step", { step: t(`session.stepName.${step}`), n: SESSION_STEPS[step]! }), undo: signUndo({ kind: "ops", ops }) };
}
