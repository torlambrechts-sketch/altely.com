"use server";
// Sharing and access (F13): share an objective with people, delegate edit rights for its cycle, and ask for, grant or deny access.
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { objectives, accessRequests, people } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { signUndo } from "./undoToken";
import { writeWithEvents, type UndoOp } from "./writeWithEvents";
import { notify } from "./notify";
import { canSee } from "./visibility";
import { canShareObjective } from "@/lib/domain/okrEdit";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const tr = (ctx: Ctx) => (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
const Id = z.string().min(1).max(64);
const Ids = z.array(Id).max(50);
const link = (id: string) => `execution?scope=all&open=obj:${id}`;

async function objective(ctx: Ctx, objId: string) {
  const id = Id.safeParse(objId);
  if (!id.success) return null;
  const [o] = await db.select().from(objectives).where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.id, id.data)));
  return o ?? null;
}
async function orgPeople(ctx: Ctx, ids: string[]) {
  const ps = await db.select({ id: people.id }).from(people).where(eq(people.orgId, ctx.org.id));
  return ids.every((id) => ps.some((p) => p.id === id));
}

/** Share with people, or delegate edit rights for the cycle (F13). The owner, the unit's leads and admins; logged; Undo. Newly added people are told. */
export async function setObjectiveAccess(slug: string, objId: string, field: "sharedWith" | "delegates", ids: string[]): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const o = await objective(ctx, objId);
  if (!o) return { ok: false, message: t("checkin.err.notFound") };
  if (!canShareObjective(ctx.actor, o)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const v = Ids.safeParse([...new Set(ids)]);
  if (!v.success || !(await orgPeople(ctx, v.data))) return { ok: false, message: t("access.err.people") };
  const ops = await writeWithEvents.update(ctx, "objectives", o.id, { [field]: v.data }, { section: "access" });
  const added = v.data.filter((id) => !(o[field] ?? []).includes(id));
  await notify(ctx.org.id, added, "review", { title: t(field === "sharedWith" ? "access.n.shared" : "access.n.delegated", { name: ctx.me.name, title: o.title }), link: link(o.id) }, ctx.me.id);
  return { ok: true, message: t(field === "sharedWith" ? "access.toast.shared" : "access.toast.delegated", { title: o.title }), undo: signUndo({ kind: "ops", ops }) };
}

/** Ask for access to an objective one may not see (F13, AC15). Its owner is told; one open request per person. */
export async function requestAccess(slug: string, objId: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const o = await objective(ctx, objId);
  if (!o || ctx.actor.viewer) return { ok: false, message: t("checkin.err.notFound") };
  if (await canSee(ctx, "objective", o.id)) return { ok: false, message: t("access.err.already") };
  const open = await db.select().from(accessRequests).where(and(eq(accessRequests.orgId, ctx.org.id), eq(accessRequests.objectiveId, o.id), eq(accessRequests.personId, ctx.me.id), eq(accessRequests.status, "pending")));
  if (open.length) return { ok: false, message: t("access.err.pending") };
  const r = await writeWithEvents.insert(ctx, "accessRequests", { objectiveId: o.id, personId: ctx.me.id, status: "pending" }, { section: "access", unitId: o.unitId });
  // Only "someone asked" goes out: the requester learns nothing about the objective.
  await notify(ctx.org.id, [o.ownerId], "review", { title: t("access.n.asked", { name: ctx.me.name, title: o.title }), link: link(o.id) }, ctx.me.id);
  return { ok: true, message: t("access.toast.asked"), undo: signUndo({ kind: "ops", ops: r.undo }) };
}

/** Grant (shares the objective with the person) or deny an access request. Who decided and when is kept; the person is told; Undo. */
export async function decideAccess(slug: string, requestId: string, grant: boolean): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const id = Id.safeParse(requestId);
  if (!id.success) return { ok: false, message: t("checkin.err.notFound") };
  const [r] = await db.select().from(accessRequests).where(and(eq(accessRequests.orgId, ctx.org.id), eq(accessRequests.id, id.data)));
  const o = r ? await objective(ctx, r.objectiveId) : null;
  if (!r || !o) return { ok: false, message: t("checkin.err.notFound") };
  if (!canShareObjective(ctx.actor, o)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (r.status !== "pending") return { ok: false, message: t("approval.err.state") };
  const ops: UndoOp[] = await writeWithEvents.update(ctx, "accessRequests", r.id, { status: grant ? "granted" : "denied", decidedBy: ctx.me.id, decidedAt: new Date() }, { section: "access", unitId: o.unitId });
  if (grant && !o.sharedWith.includes(r.personId)) ops.unshift(...await writeWithEvents.update(ctx, "objectives", o.id, { sharedWith: [...o.sharedWith, r.personId] }, { section: "access" }));
  await notify(ctx.org.id, [r.personId], "review", { title: t(grant ? "access.n.granted" : "access.n.denied", { name: ctx.me.name, title: grant ? o.title : t("access.anItem") }), link: grant ? link(o.id) : "inbox" }, ctx.me.id);
  return { ok: true, message: t(grant ? "access.toast.granted" : "access.toast.denied"), undo: signUndo({ kind: "ops", ops }) };
}
