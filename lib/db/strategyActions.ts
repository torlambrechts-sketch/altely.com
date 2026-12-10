"use server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { strategies } from "@/db/schema";
import { getCtx } from "./context";
import { signUndo } from "./undoToken";
import { writeWithEvents } from "./writeWithEvents";
import { canManageOrg } from "@/lib/domain/permissions";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const FoundationInput = z.object({
  purpose: z.string().trim().min(1).max(300),
  ambition: z.string().trim().min(1).max(300),
  howWeWork: z.array(z.string().trim().min(1).max(200)).max(10),
});

/** Strategy › Foundation › Edit: purpose, ambition and how we work. Admins only; Undo puts the old text back. */
export async function updateFoundation(slug: string, input: z.input<typeof FoundationInput>): Promise<Result> {
  const ctx = await getCtx(slug);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  if (!canManageOrg(ctx.actor)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const v = FoundationInput.safeParse(input);
  if (!v.success) return { ok: false, message: t("foundation.err") };
  const [s] = await db.select({ id: strategies.id }).from(strategies).where(eq(strategies.orgId, ctx.org.id));
  if (!s) return { ok: false, message: t("checkin.err.notFound") };
  const ops = await writeWithEvents.update(ctx, "strategies", s.id, v.data, { section: "strategy" });
  return { ok: true, message: t("foundation.toast"), undo: signUndo({ kind: "ops", ops }) };
}
