"use server";
import { z } from "zod";
import { getCtx } from "./context";
import { getPeople } from "./queries";
import { outline } from "./strategy";
import { askIntent, askAnswer, isQuestion, type AskItem } from "@/lib/domain/ask";
import { fill } from "@/lib/domain/format";
import { db } from "@/db/client";
import { pillars } from "@/db/schema";
import { asc, eq } from "drizzle-orm";

/**
 * Ask Altely: answer a question ("what is off track?", "my key results at risk") or search words across this period's
 * objectives, key results and people. Pages are matched on the client from the menu. Read-only.
 */
export async function askAltely(slug: string, q: string): Promise<{ answer: string | null; items: AskItem[] }> {
  const text = z.string().max(200).safeParse(q);
  if (!text.success) return { answer: null, items: [] };
  const ctx = await getCtx(slug);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [d, people, ps] = await Promise.all([outline(ctx, "all"), getPeople(ctx.org.id), db.select().from(pillars).where(eq(pillars.orgId, ctx.org.id)).orderBy(asc(pillars.sort))]);
  const items: AskItem[] = [
    ...d.objectives.map((o) => ({ kind: "obj" as const, id: o.id, label: o.title, sub: o.unitName ?? undefined, href: `execution?scope=all&open=obj:${o.id}` })),
    ...d.krs.map((k) => ({ kind: "kr" as const, id: k.id, label: k.title, sub: [k.unitName, k.owner?.name].filter(Boolean).join(" · "), status: k.status, ownerId: k.owner?.id ?? null, checkedIn: k.history.length > 0, href: `execution?scope=all&open=kr:${k.id}` })),
    // F8: a strategic priority opens the New objective form with an objective drafted for it.
    ...ps.map((p) => ({ kind: "priority" as const, id: p.id, label: p.title, sub: t("ask.draftPriority"), href: `execution?draft=${encodeURIComponent(p.title)}&pillar=${p.id}` })),
    ...people.map((p) => ({ kind: "person" as const, id: p.id, label: p.name, sub: p.email ?? undefined, href: `settings/organization?tab=users&open=person:${p.id}` })),
  ];
  const intent = askIntent(text.data);
  const found = askAnswer(items, intent, ctx.me.id);
  const answer = isQuestion(intent) ? t(found.length === 1 ? "ask.answer1" : "ask.answerN", { n: found.length }) : null;
  return { answer, items: found };
}
