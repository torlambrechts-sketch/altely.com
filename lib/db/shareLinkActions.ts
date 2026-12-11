"use server";
import { randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { shareLinks } from "@/db/schema";
import { getCtx } from "./context";
import { signUndo } from "./undoToken";
import { writeWithEvents } from "./writeWithEvents";
import { appUrl } from "./tokens";
import { hashShareToken } from "./shareLinks";
import { shareLinkError } from "@/lib/domain/share";
import { canManageOrg } from "@/lib/domain/permissions";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const Input = z.object({ expiresOn: z.string().max(10), label: z.string().trim().max(80).default("") });

/** F13: an admin creates an anonymous, read-only link to the board pack that stops on a date. The link is shown once (only its hash is kept). Undo. */
export async function createShareLink(slug: string, input: z.input<typeof Input>): Promise<Result & { url?: string }> {
  const ctx = await getCtx(slug);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  if (!canManageOrg(ctx.actor)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const v = Input.safeParse(input);
  const err = v.success ? shareLinkError(v.data.expiresOn, new Date().toISOString().slice(0, 10)) : "shareLink.err.date";
  if (err || !v.success) return { ok: false, message: t(err ?? "shareLink.err.date") };
  const token = randomBytes(24).toString("base64url");
  const r = await writeWithEvents.insert(ctx, "shareLinks", { tokenHash: hashShareToken(token), label: v.data.label, expiresOn: v.data.expiresOn }, { section: "reports" });
  return { ok: true, message: t("shareLink.toast.created", { date: v.data.expiresOn }), undo: signUndo({ kind: "ops", ops: r.undo }), url: `${await appUrl()}/share/${token}` };
}

/** F13: revoke a share link at once. Undo. */
export async function revokeShareLink(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  if (!canManageOrg(ctx.actor)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const [l] = await db.select().from(shareLinks).where(and(eq(shareLinks.orgId, ctx.org.id), eq(shareLinks.id, id)));
  if (!l) return { ok: false, message: t("checkin.err.notFound") };
  const ops = await writeWithEvents.update(ctx, "shareLinks", l.id, { revoked: true }, { section: "reports", kind: "removed" });
  return { ok: true, message: t("shareLink.toast.revoked"), undo: signUndo({ kind: "ops", ops }) };
}
