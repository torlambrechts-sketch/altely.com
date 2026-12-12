"use server";
import { and, eq, inArray, max, count } from "drizzle-orm";
import { db } from "@/db/client";
import { presence, people, sessionTimers, objectives, keyResults, checkIns, comments, sessionIdeas, sessionVotes, confidenceVotes, publishedReviews } from "@/db/schema";
import { getCtx } from "./context";
import { canSee } from "./visibility";
import { getPeriods } from "./periods";
import { signUndo } from "./undoToken";
import { writeWithEvents } from "./writeWithEvents";
import { othersHere, TARGET_RE, SESSION_STEPS, canFacilitate, canWriteNotes } from "@/lib/domain/presence";
import { canCreateObjective } from "@/lib/domain/okrEdit";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

export type Here = { people: { id: string; name: string; initials: string; color: string }[]; timer: { step: number; endsAt: number } | null;
  /** P14: session roles and the scribe's notes. */ roles?: { facilitatorId: string | null; scribeId: string | null; notes: string; meId: string };
  /** Changes when anyone saves something on the item (live co-editing): the page refreshes when it moves. */ version: string };

/** Heartbeat (AC19): I have `target` open; who else has? `leave` removes me. For a session, also the step timer. */
export async function heartbeat(slug: string, target: string, leave = false): Promise<Here> {
  const ctx = await getCtx(slug);
  const none: Here = { people: [], timer: null, version: "" };
  if (!TARGET_RE.test(target)) return none;
  const [kind, id] = target.split(":") as ["objective" | "kr" | "session" | "review" | "map", string];
  // F10 live review: everyone but board viewers.
  // F22: the company map of a cycle is open to everyone in the organisation.
  if (kind === "review" ? ctx.actor.viewer : kind !== "session" && kind !== "map" && !(await canSee(ctx, kind, id))) return none;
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
    timer = row && row.step >= 0 ? { step: row.step, endsAt: row.endsAt.getTime() } : null;
    return { people: ps, timer, version: await versionOf(ctx.org.id, kind, id), roles: { facilitatorId: row?.facilitatorId ?? null, scribeId: row?.scribeId ?? null, notes: row?.notes ?? "", meId: ctx.me.id } };
  }
  if (kind === "review") {
    const [r] = await db.select({ item: publishedReviews.timerItem, endsAt: publishedReviews.timerEndsAt }).from(publishedReviews).where(and(eq(publishedReviews.orgId, ctx.org.id), eq(publishedReviews.id, id)));
    timer = r && r.item !== null && r.endsAt ? { step: r.item, endsAt: r.endsAt.getTime() } : null;
  }
  return { people: ps, timer, version: kind === "map" ? "" : await versionOf(ctx.org.id, kind, id) };
}

/** The facilitator (a lead or admin) starts a session step; the timer runs for that step's minutes for everyone. */
export async function startStep(slug: string, unitId: string, step: number): Promise<Result> {
  const ctx = await getCtx(slug);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const next = (await getPeriods(ctx.org.id)).find((p) => p.state === "next");
  if (!next) return { ok: false, message: t("approval.noNext") };
  const [row] = await db.select().from(sessionTimers).where(and(eq(sessionTimers.orgId, ctx.org.id), eq(sessionTimers.periodId, next.id), eq(sessionTimers.unitId, unitId)));
  if (!canFacilitate(canCreateObjective(ctx.actor, unitId), ctx.me.id, row?.facilitatorId) || !Number.isInteger(step) || step < 0 || step >= SESSION_STEPS.length) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const endsAt = new Date(Date.now() + SESSION_STEPS[step]! * 60_000);
  const ops = row ? await writeWithEvents.update(ctx, "sessionTimers", row.id, { step, endsAt }, { unitId })
    : (await writeWithEvents.insert(ctx, "sessionTimers", { periodId: next.id, unitId, step, endsAt }, { unitId })).undo;
  return { ok: true, message: t("session.toast.step", { step: t(`session.stepName.${step}`), n: SESSION_STEPS[step]! }), undo: signUndo({ kind: "ops", ops }) };
}

/** A fingerprint of everything shown for an item: latest change time and row counts (so deletes count too). */
async function versionOf(orgId: string, kind: "objective" | "kr" | "session" | "review", id: string): Promise<string> {
  const v = (rows: { m: unknown; n: number }[]) => rows.map((r) => `${r.m instanceof Date ? r.m.getTime() : r.m ?? 0}/${r.n}`).join(",");
  const agg = (col: Parameters<typeof max>[0]) => ({ m: max(col), n: count() });
  if (kind === "review") return v([(await db.select(agg(publishedReviews.updatedAt)).from(publishedReviews).where(and(eq(publishedReviews.orgId, orgId), eq(publishedReviews.id, id))))[0]!]);
  if (kind === "session") {
    return v(await Promise.all([
      db.select(agg(sessionIdeas.updatedAt)).from(sessionIdeas).where(and(eq(sessionIdeas.orgId, orgId), eq(sessionIdeas.unitId, id))).then((r) => r[0]!),
      db.select(agg(sessionVotes.updatedAt)).from(sessionVotes).where(eq(sessionVotes.orgId, orgId)).then((r) => r[0]!),
      db.select(agg(confidenceVotes.updatedAt)).from(confidenceVotes).where(eq(confidenceVotes.orgId, orgId)).then((r) => r[0]!),
      db.select(agg(objectives.updatedAt)).from(objectives).where(and(eq(objectives.orgId, orgId), eq(objectives.unitId, id))).then((r) => r[0]!),
    ]));
  }
  const krIds = kind === "kr" ? [id] : (await db.select({ id: keyResults.id }).from(keyResults).where(and(eq(keyResults.orgId, orgId), eq(keyResults.objectiveId, id)))).map((k) => k.id);
  const ids = krIds.length ? krIds : ["-"];
  return v(await Promise.all([
    kind === "objective" ? db.select(agg(objectives.updatedAt)).from(objectives).where(and(eq(objectives.orgId, orgId), eq(objectives.id, id))).then((r) => r[0]!) : Promise.resolve({ m: 0, n: 0 }),
    db.select(agg(keyResults.updatedAt)).from(keyResults).where(and(eq(keyResults.orgId, orgId), inArray(keyResults.id, ids))).then((r) => r[0]!),
    db.select(agg(checkIns.updatedAt)).from(checkIns).where(and(eq(checkIns.orgId, orgId), inArray(checkIns.keyResultId, ids))).then((r) => r[0]!),
    db.select(agg(comments.updatedAt)).from(comments).where(and(eq(comments.orgId, orgId), inArray(comments.entityId, [id, ...krIds]))).then((r) => r[0]!),
  ]));
}

/** Live views (AC28): a stamp of the org's objectives that changes whenever anyone saves one (due dates, titles, deletes). */
export async function objectivesVersion(slug: string): Promise<string> {
  const ctx = await getCtx(slug);
  const [r] = await db.select({ m: max(objectives.updatedAt), n: count() }).from(objectives).where(eq(objectives.orgId, ctx.org.id));
  return `${r?.m instanceof Date ? r.m.getTime() : r?.m ?? 0}/${r?.n ?? 0}`;
}

/** P14: the session's roles row for the next period (created on first use). */
async function rolesRow(ctx: Awaited<ReturnType<typeof getCtx>>, unitId: string) {
  const next = (await getPeriods(ctx.org.id)).find((p) => p.state === "next");
  if (!next) return null;
  const [row] = await db.select().from(sessionTimers).where(and(eq(sessionTimers.orgId, ctx.org.id), eq(sessionTimers.periodId, next.id), eq(sessionTimers.unitId, unitId)));
  return { next, row };
}
async function setRoles(ctx: Awaited<ReturnType<typeof getCtx>>, r: NonNullable<Awaited<ReturnType<typeof rolesRow>>>, unitId: string, values: { facilitatorId?: string | null; scribeId?: string | null; notes?: string }) {
  return r.row ? await writeWithEvents.update(ctx, "sessionTimers", r.row.id, values, { unitId })
    : (await writeWithEvents.insert(ctx, "sessionTimers", { periodId: r.next.id, unitId, step: -1, endsAt: new Date(), ...values }, { unitId })).undo;
}

/** P14: a team lead (or admin) names the session's facilitator from the team (empty = only the leads). Undo. */
export async function setFacilitator(slug: string, unitId: string, personId: string | null): Promise<Result> {
  const ctx = await getCtx(slug);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  if (!canCreateObjective(ctx.actor, String(unitId ?? ""))) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const r = await rolesRow(ctx, unitId); if (!r) return { ok: false, message: t("approval.noNext") };
  const [p] = personId ? await db.select({ id: people.id, name: people.name }).from(people).where(and(eq(people.orgId, ctx.org.id), eq(people.id, personId))) : [];
  if (personId && !p) return { ok: false, message: t("okrEdit.err.invalid") };
  const ops = await setRoles(ctx, r, unitId, { facilitatorId: p?.id ?? null });
  return { ok: true, message: p ? t("session.toast.facilitator", { name: p.name }) : t("session.toast.noFacilitator"), undo: signUndo({ kind: "ops", ops }) };
}

/** P14: anyone in the team's session takes the scribe role. Undo. */
export async function takeSessionScribe(slug: string, unitId: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const t = (k: string) => ctx.t[k] ?? k;
  if (ctx.actor.viewer) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const r = await rolesRow(ctx, String(unitId ?? "")); if (!r) return { ok: false, message: t("approval.noNext") };
  const ops = await setRoles(ctx, r, unitId, { scribeId: ctx.me.id });
  return { ok: true, message: t("session.toast.scribe"), undo: signUndo({ kind: "ops", ops }) };
}

/** P14: the scribe (or a facilitator) saves the session notes. Undo. */
export async function saveSessionNotes(slug: string, unitId: string, notes: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const t = (k: string) => ctx.t[k] ?? k;
  const r = await rolesRow(ctx, String(unitId ?? "")); if (!r) return { ok: false, message: t("approval.noNext") };
  const fac = canFacilitate(canCreateObjective(ctx.actor, unitId), ctx.me.id, r.row?.facilitatorId);
  if (!canWriteNotes(fac, ctx.me.id, r.row?.scribeId)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const v = String(notes ?? "").slice(0, 4000);
  const ops = await setRoles(ctx, r, unitId, { notes: v });
  return { ok: true, message: t("session.toast.notes"), undo: signUndo({ kind: "ops", ops }) };
}
