import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { frameworkPacks, plans, people } from "@/db/schema";
import { getCompanyFoundation } from "./strategy";
import { getRoles } from "./queries";
import type { Ctx } from "./context";

/** Onboarding: organisation, foundation start, spreadsheet import, invite leaders. */
export async function onboardingVM(ctx: Ctx) {
  const [packs, f, roles] = await Promise.all([db.select().from(frameworkPacks).orderBy(asc(frameworkPacks.sort)), getCompanyFoundation(ctx), getRoles(ctx.org.id)]);
  return {
    org: { name: ctx.org.name, framework: ctx.org.framework, onboarded: !!ctx.org.settings.onboarded },
    frameworks: packs.map((p) => ({ value: p.key, label: p.name })),
    purpose: f?.purpose ?? "",
    ambition: (f?.items ?? []).filter((i) => i.section === "ambition").map((i) => ({ id: i.id, key: i.key, text: i.text, value: i.value })),
    // Roles are seeded in order Admin, Strategy owner, …: leaders get the second role.
    leaderRoleId: roles[1]?.id ?? null,
  };
}

/** Settings › Plans: the plans on offer, the current plan and seats in use. */
export async function plansVM(ctx: Ctx) {
  const [ps, ppl] = await Promise.all([db.select().from(plans).orderBy(asc(plans.sort)), db.select({ status: people.status }).from(people).where(eq(people.orgId, ctx.org.id))]);
  const current = ctx.org.settings.plan ?? ps[0]?.key ?? "";
  const seats = ppl.filter((p) => p.status !== "inactive").length;
  return { plans: ps.map((p) => ({ key: p.key, name: p.name, pricePerSeat: p.pricePerSeat, currency: p.currency, maxSeats: p.maxSeats, description: p.description, features: p.features, fits: p.maxSeats == null || seats <= p.maxSeats })), current, seats };
}
