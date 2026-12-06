import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { users, people, orgs } from "@/db/schema";
import { findToken } from "./tokens";

export async function checkToken(kind: "reset" | "verify" | "invite", token: string) {
  return findToken(kind, token);
}

/** What the invite page shows: the organisation, the invited email, and whether that email already has a login. */
export async function inviteDetails(token: string) {
  const tok = await findToken("invite", token);
  if (!tok?.personId) return null;
  const [p] = await db.select({ name: people.name, org: orgs.name }).from(people).innerJoin(orgs, eq(orgs.id, people.orgId)).where(eq(people.id, tok.personId));
  if (!p) return null;
  const [u] = await db.select({ id: users.id }).from(users).where(eq(users.email, tok.email));
  return { org: p.org, email: tok.email, name: p.name, hasAccount: !!u };
}
