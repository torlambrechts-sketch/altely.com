"use server";
import { z } from "zod";
import { getCtx } from "./context";
import { signUndo } from "./undoToken";
import { writeWithEvents, type UndoOp } from "./writeWithEvents";
import { teamHome } from "./home";
import { mutedOf } from "./notify";
import { isMuted } from "@/lib/domain/notify";
import { canEditUnit } from "@/lib/domain/permissions";
import { nudgeTargets } from "@/lib/domain/reports";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

/** P4 "nudge others": the team lead sends an in-app reminder to everyone in the team who still has key results due this week. Undo takes them back. */
export async function nudgeTeam(slug: string, unitId: unknown): Promise<Result> {
  const ctx = await getCtx(slug);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const id = z.string().min(1).max(64).safeParse(unitId);
  if (!id.success) return { ok: false, message: t("okrEdit.err.invalid") };
  if (!canEditUnit(ctx.actor, id.data)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const d = await teamHome(ctx, id.data);
  if (!d || d.unit.id !== id.data) return { ok: false, message: t("okrEdit.err.invalid") };
  const ids = nudgeTargets(d.members.map((m) => ({ id: m.person.id, due: m.due })), ctx.me.id);
  const muted = await mutedOf(ctx.org.id, ids);
  const to = ids.filter((p) => !isMuted("checkin_due", muted.get(p) ?? []));
  if (!to.length) return { ok: false, message: t("nudge.none") };
  const ops: UndoOp[] = [];
  for (const personId of to) {
    const r = await writeWithEvents.insert(ctx, "notifications", { personId, kind: "checkin_due", title: t("nudge.title", { name: ctx.me.name, team: d.unit.name }), body: "", link: "home?tab=me" }, { section: "check-in", unitId: id.data });
    ops.push(...r.undo);
  }
  return { ok: true, message: t(to.length === 1 ? "nudge.sent1" : "nudge.sentN", { n: to.length }), undo: signUndo({ kind: "ops", ops }) };
}
