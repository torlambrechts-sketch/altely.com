"use server";
import { signUndo, readUndo } from "./undoToken";
import { cookies } from "next/headers";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { units, people, members, userPrefs, roles, orgs } from "@/db/schema";
import { parseCsv, validateImport } from "@/lib/domain/csvImport";
import { getCtx, PERSON_COOKIE } from "./context";
import { getUnits } from "./queries";
import { writeWithEvents, logSettings, type UndoOp } from "./writeWithEvents";
import { sendInvite } from "./mail";
import { canManageOrg } from "@/lib/domain/permissions";
import { descendantIds } from "@/lib/domain/units";
import { fill } from "@/lib/domain/format";
import { UNIT_TYPES } from "@/lib/domain/enums";

export type Result = { ok: true; message: string; undo?: string } | { ok: false; message: string };

async function admin(slug: string) {
  const ctx = await getCtx(slug);
  if (!canManageOrg(ctx.actor)) throw new Error("Not allowed");
  return ctx;
}

const UnitInput = z.object({
  name: z.string().trim().min(1),
  type: z.enum(UNIT_TYPES),
  parentId: z.string().nullable(),
  leadId: z.string().nullable(),
  headcount: z.coerce.number().int().min(0).default(0),
});

export async function addUnit(slug: string, input: z.input<typeof UnitInput>): Promise<Result> {
  const ctx = await admin(slug);
  const v = UnitInput.safeParse(input);
  if (!v.success) return { ok: false, message: ctx.t["org.err.nameRequired"] ?? "" };
  const r = await writeWithEvents.insert(ctx, "units", { ...v.data, sort: 999 }, { section: "units" });
  return { ok: true, message: fill(ctx.t["org.toast.unitAdded"] ?? "", { name: v.data.name }), undo: signUndo({ kind: "ops", ops: r.undo }) };
}

export async function deleteUnit(slug: string, id: string): Promise<Result> {
  const ctx = await admin(slug);
  const all = await getUnits(ctx.org.id);
  const ids = descendantIds(all, id);
  const unit = all.find((u) => u.id === id);
  if (!unit) return { ok: false, message: "" };
  // Sub-units and memberships go with the unit (the database cascades); Undo puts them back, parents before children.
  const below = (await db.select().from(units).where(eq(units.orgId, ctx.org.id))).filter((u) => u.id !== id && ids.includes(u.id));
  const depth = (u: { parentId: string | null }): number => { const p = below.find((x) => x.id === u.parentId); return p ? 1 + depth(p) : 0; };
  below.sort((a, b) => depth(a) - depth(b));
  const mem = (await db.select().from(members).where(eq(members.orgId, ctx.org.id))).filter((m) => ids.includes(m.unitId));
  const ops = await writeWithEvents.remove(ctx, "units", id, [...below.map((u) => ({ table: "units" as const, rows: [u] })), { table: "members", rows: mem }], { section: "units" });
  return { ok: true, message: fill(ctx.t["org.toast.unitDeleted"] ?? "", { name: unit.name }), undo: signUndo({ kind: "ops", ops }) };
}

export async function setPersonRole(slug: string, personId: string, roleId: string): Promise<Result> {
  const ctx = await admin(slug);
  const [before] = await db.select().from(people).where(and(eq(people.orgId, ctx.org.id), eq(people.id, personId)));
  if (!before) return { ok: false, message: "" };
  const [r] = await db.select({ name: roles.name }).from(roles).where(and(eq(roles.orgId, ctx.org.id), eq(roles.id, String(roleId ?? ""))));
  if (!r) return { ok: false, message: "" };
  const ops = await writeWithEvents.update(ctx, "people", personId, { roleId }, { section: "people" });
  return { ok: true, message: fill(ctx.t["org.toast.roleChanged"] ?? "", { name: before.name, role: r.name }), undo: signUndo({ kind: "ops", ops }) };
}

export async function setPersonHomeUnit(slug: string, personId: string, unitId: string): Promise<Result> {
  const ctx = await admin(slug);
  const [p] = await db.select().from(people).where(and(eq(people.orgId, ctx.org.id), eq(people.id, personId)));
  if (!p) return { ok: false, message: "" };
  const [u] = await db.select({ name: units.name }).from(units).where(and(eq(units.orgId, ctx.org.id), eq(units.id, String(unitId ?? ""))));
  if (!u) return { ok: false, message: "" };
  const mine = await db.select().from(members).where(and(eq(members.orgId, ctx.org.id), eq(members.personId, personId)));
  const meta = { section: "people", unitId };
  const ops: UndoOp[] = [];
  for (const m of mine.filter((m) => m.isPrimary && m.unitId !== unitId)) ops.push(...(await writeWithEvents.update(ctx, "members", m.id, { isPrimary: false }, meta)));
  const there = mine.find((m) => m.unitId === unitId);
  if (there) { if (!there.isPrimary) ops.push(...(await writeWithEvents.update(ctx, "members", there.id, { isPrimary: true }, meta))); }
  else ops.push(...(await writeWithEvents.insert(ctx, "members", { personId, unitId, isPrimary: true }, meta)).undo);
  return { ok: true, message: fill(ctx.t["org.toast.unitChanged"] ?? "", { name: p.name, unit: u.name }), undo: signUndo({ kind: "ops", ops: ops.reverse() }) };
}

const InviteInput = z.object({ name: z.string().trim().min(1), email: z.string().trim().email(), title: z.string().trim().default(""), roleId: z.string().nullable(), unitId: z.string().nullable() });

export async function invitePerson(slug: string, input: z.input<typeof InviteInput>): Promise<Result> {
  const ctx = await admin(slug);
  const v = InviteInput.safeParse(input);
  if (!v.success) return { ok: false, message: ctx.t[v.error.issues[0]?.path[0] === "email" ? "org.err.emailInvalid" : "org.err.nameRequired"] ?? "" };
  const r = await createInvited(ctx, v.data);
  return { ok: true, message: fill(ctx.t["org.toast.invited"] ?? "", { name: v.data.name }), undo: signUndo({ kind: "ops", ops: r.undo }) };
}

/** Create an invited person (with home unit) and send the invitation. */
async function createInvited(ctx: Awaited<ReturnType<typeof admin>>, p: { name: string; email: string; title: string; roleId: string | null; unitId: string | null }) {
  const initials = p.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  // Avatar colour comes from the org's existing palette of people (data), cycling.
  const existing = await db.select({ color: people.color }).from(people).where(eq(people.orgId, ctx.org.id));
  const color = existing[existing.length % Math.max(existing.length, 1)]?.color ?? existing[0]?.color ?? "";
  const meta = { section: "people", unitId: p.unitId };
  const row = await writeWithEvents.insert(ctx, "people", { name: p.name, email: p.email, title: p.title, roleId: p.roleId, initials, color, status: "invited" }, meta);
  const undo = [...row.undo];
  if (p.unitId) undo.unshift(...(await writeWithEvents.insert(ctx, "members", { personId: row.id, unitId: p.unitId, isPrimary: true, status: "invited" }, meta)).undo);
  await sendInvite(row.id, ctx.me.name);
  return { id: row.id, undo };
}

export type ImportResult = Result & { created?: { line: number; name: string }[]; errors?: { line: number; text: string }[] };

/** Settings › Users: invite everyone in a CSV (name, email, title, role, unit). Bad rows are listed, good rows are created. */
export async function importPeopleCsv(slug: string, csv: string): Promise<ImportResult> {
  const ctx = await admin(slug);
  if (csv.length > 200_000) return { ok: false, message: ctx.t["csv.err.tooBig"] ?? "" };
  const [rs, us, ps] = await Promise.all([
    db.select({ id: roles.id, name: roles.name }).from(roles).where(eq(roles.orgId, ctx.org.id)),
    getUnits(ctx.org.id),
    db.select({ email: people.email }).from(people).where(eq(people.orgId, ctx.org.id)),
  ]);
  const { ok, errors } = validateImport(parseCsv(csv), { roles: rs, units: us.map((u) => ({ id: u.id, name: u.name })), emails: ps.map((p) => p.email ?? "").filter(Boolean) });
  const ops: UndoOp[] = [];
  for (const r of ok) ops.unshift(...(await createInvited(ctx, r)).undo);
  return {
    ok: true, message: fill(ctx.t["csv.toast"] ?? "", { n: ok.length, e: errors.length }),
    undo: ops.length ? signUndo({ kind: "ops", ops }) : undefined,
    created: ok.map((r) => ({ line: r.line, name: r.name })),
    errors: errors.map((e) => ({ line: e.line, text: fill(ctx.t[`csv.err.${e.code}`] ?? e.code, { name: e.name, value: e.value ?? "" }) })),
  };
}

export async function deletePerson(slug: string, id: string): Promise<Result> {
  const ctx = await admin(slug);
  const [p] = await db.select().from(people).where(and(eq(people.orgId, ctx.org.id), eq(people.id, id)));
  if (!p) return { ok: false, message: "" };
  const mem = await db.select().from(members).where(and(eq(members.orgId, ctx.org.id), eq(members.personId, id)));
  const led = await db.select({ id: units.id }).from(units).where(and(eq(units.orgId, ctx.org.id), eq(units.leadId, id)));
  // Logged in History like every tracked write; Undo brings back the person, their memberships and the units they led.
  const ops = await writeWithEvents.remove(ctx, "people", id, [{ table: "members", rows: mem }], { section: "people" });
  ops.push(...led.map((l) => ({ op: "update" as const, table: "units" as const, id: l.id, values: { leadId: id } })));
  return { ok: true, message: fill(ctx.t["org.toast.personDeleted"] ?? "", { name: p.name }), undo: signUndo({ kind: "ops", ops }) };
}

/** Reverts the write described by an undo token returned above. */
export async function undo(slug: string, token: string): Promise<boolean> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const u = readUndo(token) as any;
  if (!u) return false;
  if (u.kind === "pref") {
    const ctx = await getCtx(slug);
    await db.insert(userPrefs).values({ orgId: ctx.org.id, personId: ctx.me.id, key: u.key, value: u.value })
      .onConflictDoUpdate({ target: [userPrefs.orgId, userPrefs.personId, userPrefs.key], set: { value: u.value, updatedAt: new Date() } });
    return true;
  }
  if (u.kind === "ops") {
    const ctx = await getCtx(slug);
    await writeWithEvents.undo(ctx, u.ops);
    return true;
  }
  const ctx = await admin(slug);
  switch (u.kind) {
    case "cycle": {
      const [o] = await db.select({ settings: orgs.settings }).from(orgs).where(eq(orgs.id, ctx.org.id));
      await db.update(orgs).set({ settings: u.settings }).where(eq(orgs.id, ctx.org.id));
      await logSettings(ctx, (o?.settings ?? {}) as Record<string, unknown>, u.settings as Record<string, unknown>, "undo"); // AC46: the undo is history too
      await writeWithEvents.undo(ctx, u.ops); break;
    }
  }
  return true;
}

/** F13: end a person's access after a day (or keep it open with null). Admins; Undo. */
export async function setAccessUntil(slug: string, personId: string, until: string | null): Promise<Result> {
  const ctx = await admin(slug);
  const v = until ? String(until) : null;
  if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return { ok: false, message: ctx.t["org.err.accessDate"] ?? "" };
  const [p] = await db.select().from(people).where(and(eq(people.orgId, ctx.org.id), eq(people.id, String(personId ?? ""))));
  if (!p) return { ok: false, message: "" };
  const ops = await writeWithEvents.update(ctx, "people", p.id, { accessUntil: v }, { section: "people" });
  return { ok: true, message: fill(ctx.t[v ? "org.toast.accessUntil" : "org.toast.accessOpen"] ?? "", { name: p.name, date: v ?? "" }), undo: signUndo({ kind: "ops", ops }) };
}

/** F13, demo only: after a demo person's access ended, go back to the default person. */
export async function leaveEndedPerson(slug: string) {
  const [org] = await db.select().from(orgs).where(eq(orgs.slug, String(slug ?? "")));
  if (org?.isDemo) (await cookies()).delete(PERSON_COOKIE);
}

/** Demo only: switch which demo person you are. */
export async function signInAs(slug: string, personId: string) {
  const ctx = await getCtx(slug);
  if (!ctx.org.isDemo) return;
  (await cookies()).set(PERSON_COOKIE, personId, { path: "/", httpOnly: true, sameSite: "lax" });
}

const PrefInput = z.object({ key: z.string().min(1).max(120), value: z.unknown().refine((v) => v !== undefined && JSON.stringify(v).length <= 8000) });
export async function setPref(slug: string, key: string, value: unknown) {
  const ctx = await getCtx(slug);
  if (!PrefInput.safeParse({ key, value }).success) return;
  await db.insert(userPrefs).values({ orgId: ctx.org.id, personId: ctx.me.id, key, value })
    .onConflictDoUpdate({ target: [userPrefs.orgId, userPrefs.personId, userPrefs.key], set: { value, updatedAt: new Date() } });
}

/** Send the invitation email again (invited people only). */
export async function resendInvite(slug: string, personId: string): Promise<Result> {
  const ctx = await admin(slug);
  const [p] = await db.select().from(people).where(and(eq(people.orgId, ctx.org.id), eq(people.id, personId)));
  if (!p || p.status !== "invited") return { ok: false, message: ctx.t["err.invalid"] ?? "" };
  const r = await sendInvite(personId, ctx.me.name);
  return { ok: true, message: fill(ctx.t["demo" in r ? "org.toast.inviteDemo" : "org.toast.inviteSent"] ?? "", { name: p.name }) };
}
