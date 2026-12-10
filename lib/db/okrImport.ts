import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { people } from "@/db/schema";
import { getUnits } from "./queries";
import type { Ctx } from "./context";

/** The org's units and people, to check an import against (Settings › OKRs › Import preview). */
export async function importRef(ctx: Ctx) {
  const orgId = ctx.org.id;
  const [us, ps] = await Promise.all([getUnits(orgId), db.select({ id: people.id, name: people.name, email: people.email }).from(people).where(eq(people.orgId, orgId))]);
  return { units: us.map((u) => ({ id: u.id, name: u.name })), people: ps };
}

