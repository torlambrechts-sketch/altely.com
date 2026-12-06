"use server";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { users, orgs, roles, people, units, members, foundations } from "@/db/schema";
import { getStrings } from "./context";
import { startSession, endSession, userOrgs } from "./auth";
import { hashPassword, verifyPassword, safeNext, slugify } from "@/lib/auth/password";
import { DEFAULT_ROLES } from "@/db/seed/product";

export type AuthState = { error?: string; values?: Record<string, string> };

const SignUp = z.object({
  name: z.string().trim().min(1, "auth.err.name"),
  email: z.string().trim().toLowerCase().email("auth.err.email"),
  password: z.string().min(8, "auth.err.password"),
  org: z.string().trim().min(2, "auth.err.org"),
});

/** Create an account and a new organisation; the person who signs up is its admin. */
export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const t = await getStrings("");
  const raw = Object.fromEntries(["name", "email", "password", "org"].map((k) => [k, String(form.get(k) ?? "")]));
  const values = { name: raw.name!, email: raw.email!, org: raw.org! };
  const v = SignUp.safeParse(raw);
  if (!v.success) return { error: t[v.error.issues[0]!.message] ?? "", values };
  const { name, email, password, org } = v.data;
  if ((await db.select({ id: users.id }).from(users).where(eq(users.email, email))).length) return { error: t["auth.err.exists"] ?? "", values };

  const [user] = await db.insert(users).values({ email, name, passwordHash: await hashPassword(password) }).returning();
  let slug = slugify(org);
  for (let i = 2; (await db.select({ id: orgs.id }).from(orgs).where(eq(orgs.slug, slug))).length; i++) slug = `${slugify(org)}-${i}`;
  const year = new Date().getFullYear();
  const [o] = await db.insert(orgs).values({ slug, name: org, framework: "okr", settings: { period: `${year}–${year + 3}`, language: "English" }, createdBy: user!.id }).returning();
  const roleRows = await db.insert(roles).values(DEFAULT_ROLES.map((r, i) => ({ ...r, orgId: o!.id, isSystem: true, sort: i }))).returning();
  const initials = name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const [me] = await db.insert(people).values({ orgId: o!.id, userId: user!.id, name, initials, email, title: "", color: "var(--navy)", roleId: roleRows.find((r) => r.isAdmin)!.id, status: "active", lastActiveAt: new Date() }).returning();
  const [root] = await db.insert(units).values({ orgId: o!.id, name: org, type: "group", leadId: me!.id, headcount: 1 }).returning();
  await db.insert(members).values({ orgId: o!.id, personId: me!.id, unitId: root!.id, role: "admin", isPrimary: true });
  await db.insert(foundations).values({ orgId: o!.id, title: `${org} ${t["auth.strategyWord"] ?? ""}`.trim(), status: "draft", version: 1, approverId: me!.id });
  await startSession(user!.id);
  redirect(`/${slug}/home`);
}

const SignIn = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1) });

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const t = await getStrings("");
  const email = String(form.get("email") ?? "");
  const v = SignIn.safeParse({ email, password: String(form.get("password") ?? "") });
  const wrong = { error: t["auth.err.wrong"] ?? "", values: { email } };
  if (!v.success) return wrong;
  const [user] = await db.select().from(users).where(eq(users.email, v.data.email));
  if (!user || !(await verifyPassword(v.data.password, user.passwordHash))) return wrong;
  await startSession(user.id);
  const next = safeNext(String(form.get("next") ?? ""));
  const first = (await userOrgs(user.id))[0];
  redirect(next ?? (first ? `/${first.slug}/home` : "/"));
}

export async function signOut() {
  await endSession();
  redirect("/");
}

/** Open the demo organisation (no account needed). */
export async function openDemo() {
  const [demo] = await db.select({ slug: orgs.slug }).from(orgs).where(eq(orgs.isDemo, true)).limit(1);
  redirect(demo ? `/${demo.slug}/home` : "/sign-up");
}
