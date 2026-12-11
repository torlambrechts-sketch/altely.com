import "server-only";
import { createHash } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { orgs, people, shareLinks } from "@/db/schema";
import { getStrings, type Ctx } from "./context";
import { reportReview } from "./reports";
import { shareLinkActive } from "@/lib/domain/share";
import { canManageOrg } from "@/lib/domain/permissions";

export const hashShareToken = (token: string) => createHash("sha256").update(`share:${token}`).digest("hex");
const today = () => new Date().toISOString().slice(0, 10);

export type ShareLinkRow = { id: string; label: string; expiresOn: string; active: boolean; createdBy: string };

/** Reports › Board: the org's share links (admins only). */
export async function shareLinksOf(ctx: Ctx): Promise<{ rows: ShareLinkRow[]; canManage: boolean }> {
  if (!canManageOrg(ctx.actor)) return { rows: [], canManage: false };
  const rows = await db.select({ l: shareLinks, by: people.name }).from(shareLinks).leftJoin(people, eq(people.id, shareLinks.createdBy))
    .where(and(eq(shareLinks.orgId, ctx.org.id), eq(shareLinks.revoked, false))).orderBy(desc(shareLinks.createdAt));
  return { rows: rows.map(({ l, by }) => ({ id: l.id, label: l.label, expiresOn: l.expiresOn, active: shareLinkActive(l, today()), createdBy: by ?? "" })), canManage: true };
}

/**
 * The board pack behind an anonymous link, read as a board viewer (company OKRs only), or null when the link is unknown, revoked or expired.
 * Nobody is signed in: the context's person is a stand-in that belongs to no unit.
 */
export async function sharedBoard(token: string) {
  if (!/^[A-Za-z0-9_-]{20,80}$/.test(token)) return null;
  const [l] = await db.select().from(shareLinks).where(eq(shareLinks.tokenHash, hashShareToken(token)));
  if (!l || !shareLinkActive(l, today())) return l ? { expired: true as const, expiresOn: l.expiresOn } : null;
  const org = await db.query.orgs.findFirst({ where: eq(orgs.id, l.orgId) });
  if (!org) return null;
  const id = `share:${l.id}`;
  const me = { id, orgId: org.id, name: "", email: "", initials: "", color: "", roleId: null, userId: null } as unknown as typeof people.$inferSelect;
  const ctx: Ctx = { org, me, actor: { personId: id, isAdmin: false, leadOf: [], viewer: true, memberOf: [] }, t: await getStrings() };
  return { expired: false as const, org: org.name, expiresOn: l.expiresOn, review: await reportReview(ctx, undefined, { company: true }) };
}
