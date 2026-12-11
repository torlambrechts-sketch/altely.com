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
import { writeWithEvents, logSettings } from "./writeWithEvents";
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
  const [row] = await db.insert(units).values({ ...v.data, orgId: ctx.org.id, createdBy: ctx.me.id, sort: 999 }).returning();
  return { ok: true, message: fill(ctx.t["org.toast.unitAdded"] ?? "", { name: v.data.name }), undo: signUndo({ kind: "unit-add", id: row!.id }) };
}

export async function deleteUnit(slug: string, id: string): Promise<Result> {
  const ctx = await admin(slug);
  const all = await getUnits(ctx.org.id);
  const ids = descendantIds(all, id);
  const snapUnits = await db.select().from(units).where(and(eq(units.orgId, ctx.org.id)));
  const snapMembers = await db.select().from(members).where(eq(members.orgId, ctx.org.id));
  const keepUnits = snapUnits.filter((u) => ids.includes(u.id));
  const keepMembers = snapMembers.filter((m) => ids.includes(m.unitId));
  await db.delete(units).where(and(eq(units.orgId, ctx.org.id), eq(units.id, id)));
  const name = keepUnits.find((u) => u.id === id)?.name ?? "";
  return { ok: true, message: fill(ctx.t["org.toast.unitDeleted"] ?? "", { name }), undo: signUndo({ kind: "unit-restore", units: keepUnits, members: keepMembers }) };
}

export async function setPersonRole(slug: string, personId: string, roleId: string): Promise<Result> {
  const ctx = await admin(slug);
  const [before] = await db.select().from(people).where(and(eq(people.orgId, ctx.org.id), eq(people.id, personId)));
  if (!before) return { ok: false, message: "" };
  await db.update(people).set({ roleId, updatedAt: new Date() }).where(and(eq(people.orgId, ctx.org.id), eq(people.id, personId)));
  const role = (await db.query.roles.findFirst({ where: (r, { eq }) => eq(r.id, roleId) }))?.name ?? "";
  return { ok: true, message: fill(ctx.t["org.toast.roleChanged"] ?? "", { name: before.name, role }), undo: signUndo({ kind: "person-role", id: personId, roleId: before.roleId }) };
}

export async function setPersonHomeUnit(slug: string, personId: string, unitId: string): Promise<Result> {
  const ctx = await admin(slug);
  const [p] = await db.select().from(people).where(and(eq(people.orgId, ctx.org.id), eq(people.id, personId)));
  if (!p) return { ok: false, message: "" };
  const prev = await db.select().from(members).where(and(eq(members.personId, personId), eq(members.isPrimary, true)));
  await db.update(members).set({ isPrimary: false }).where(eq(members.personId, personId));
  await db.insert(members).values({ orgId: ctx.org.id, personId, unitId, isPrimary: true })
    .onConflictDoUpdate({ target: [members.personId, members.unitId], set: { isPrimary: true } });
  const unit = (await db.query.units.findFirst({ where: (u, { eq }) => eq(u.id, unitId) }))?.name ?? "";
  return { ok: true, message: fill(ctx.t["org.toast.unitChanged"] ?? "", { name: p.name, unit }), undo: signUndo({ kind: "person-unit", id: personId, unitId: prev[0]?.unitId ?? null }) };
}

const InviteInput = z.object({ name: z.string().trim().min(1), email: z.string().trim().email(), title: z.string().trim().default(""), roleId: z.string().nullable(), unitId: z.string().nullable() });

export async function invitePerson(slug: string, input: z.input<typeof InviteInput>): Promise<Result> {
  const ctx = await admin(slug);
  const v = InviteInput.safeParse(input);
  if (!v.success) return { ok: false, message: ctx.t[v.error.issues[0]?.path[0] === "email" ? "org.err.emailInvalid" : "org.err.nameRequired"] ?? "" };
  const id = await createInvited(ctx, v.data);
  return { ok: true, message: fill(ctx.t["org.toast.invited"] ?? "", { name: v.data.name }), undo: signUndo({ kind: "person-delete", id }) };
}

/** Create an invited person (with home unit) and send the invitation. */
async function createInvited(ctx: Awaited<ReturnType<typeof admin>>, p: { name: string; email: string; title: string; roleId: string | null; unitId: string | null }) {
  const initials = p.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  // Avatar colour comes from the org's existing palette of people (data), cycling.
  const existing = await db.select({ color: people.color }).from(people).where(eq(people.orgId, ctx.org.id));
  const color = existing[existing.length % Math.max(existing.length, 1)]?.color ?? existing[0]?.color ?? "";
  const [row] = await db.insert(people).values({ orgId: ctx.org.id, name: p.name, email: p.email, title: p.title, roleId: p.roleId, initials, color, status: "invited", createdBy: ctx.me.id }).returning();
  if (p.unitId) await db.insert(members).values({ orgId: ctx.org.id, personId: row!.id, unitId: p.unitId, isPrimary: true, status: "invited" });
  await sendInvite(row!.id, ctx.me.name);
  return row!.id;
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
  const ids: string[] = [];
  for (const r of ok) ids.push(await createInvited(ctx, r));
  return {
    ok: true, message: fill(ctx.t["csv.toast"] ?? "", { n: ok.length, e: errors.length }),
    undo: ids.length ? signUndo({ kind: "people-delete", ids }) : undefined,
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
  const revive = <T extends Record<string, unknown>>(r: T) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, /At$/.test(k) && v ? new Date(v as string) : v])) as T;
  switch (u.kind) {
    case "unit-add": await db.delete(units).where(and(eq(units.orgId, ctx.org.id), eq(units.id, u.id))); break;
    case "unit-restore": {
      const list = u.units as (typeof units.$inferSelect)[];
      const ordered = [...list].sort((a, b) => (list.some((x) => x.id === a.parentId) ? 1 : 0) - (list.some((x) => x.id === b.parentId) ? 1 : 0));
      // insert parents before children
      const done2 = new Set<string>();
      while (done2.size < ordered.length) for (const x of ordered) if (!done2.has(x.id) && (!x.parentId || done2.has(x.parentId) || !list.some((y) => y.id === x.parentId))) { await db.insert(units).values(revive(x)); done2.add(x.id); }
      if (u.members.length) await db.insert(members).values(u.members.map(revive));
      break;
    }
    case "person-role": await db.update(people).set({ roleId: u.roleId }).where(and(eq(people.orgId, ctx.org.id), eq(people.id, u.id))); break;
    case "person-unit":
      await db.update(members).set({ isPrimary: false }).where(eq(members.personId, u.id));
      if (u.unitId) await db.update(members).set({ isPrimary: true }).where(and(eq(members.personId, u.id), eq(members.unitId, u.unitId)));
      break;
    case "person-delete": await db.delete(people).where(and(eq(people.orgId, ctx.org.id), eq(people.id, u.id))); break;
    case "org-name": await db.update(orgs).set({ name: u.name }).where(eq(orgs.id, ctx.org.id)); break;
    case "cycle": {
      const [o] = await db.select({ settings: orgs.settings }).from(orgs).where(eq(orgs.id, ctx.org.id));
      await db.update(orgs).set({ settings: u.settings }).where(eq(orgs.id, ctx.org.id));
      await logSettings(ctx, (o?.settings ?? {}) as Record<string, unknown>, u.settings as Record<string, unknown>, "undo"); // AC46: the undo is history too
      await writeWithEvents.undo(ctx, u.ops); break;
    }
    case "people-delete": for (const id of u.ids as string[]) await db.delete(people).where(and(eq(people.orgId, ctx.org.id), eq(people.id, id))); break;
    case "person-restore":
      await db.insert(people).values(revive(u.person));
      if (u.members.length) await db.insert(members).values(u.members.map(revive));
      for (const id of u.led) await db.update(units).set({ leadId: u.person.id }).where(eq(units.id, id));
      break;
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
