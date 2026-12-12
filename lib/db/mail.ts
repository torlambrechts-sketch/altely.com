import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { orgs, people, units, keyResults, helpRequests } from "@/db/schema";
import { getStrings, type Ctx } from "./context";
import { askRecipient, type AskEvent } from "@/lib/domain/askMail";
import { issueToken, appUrl } from "./tokens";
import { renderEmail } from "@/lib/email/render";
import { sendEmail } from "@/lib/email/send";
import { APP_NAME } from "@/lib/config";

async function send(kind: "invite" | "reset" | "verify", to: string, name: string, path: string, vars: Record<string, string>) {
  const t = await getStrings();
  const link = `${await appUrl()}${path}`;
  const m = renderEmail(t, kind, { name, ...vars }, link, APP_NAME);
  return sendEmail({ to, toName: name, ...m });
}

export async function sendVerifyEmail(user: { id: string; email: string; name: string }) {
  const token = await issueToken("verify", { email: user.email, userId: user.id });
  return send("verify", user.email, user.name, `/verify-email/${token}`, {});
}

export async function sendResetEmail(user: { id: string; email: string; name: string }) {
  const token = await issueToken("reset", { email: user.email, userId: user.id });
  return send("reset", user.email, user.name, `/reset-password/${token}`, {});
}

/** Invitation with a link to set a password and join. Never sent for the demo organisation. */
export async function sendInvite(personId: string, inviterName: string) {
  const [p] = await db.select({ p: people, org: orgs }).from(people).innerJoin(orgs, eq(orgs.id, people.orgId)).where(eq(people.id, personId));
  if (!p || p.org.isDemo) return { sent: false, demo: true };
  const token = await issueToken("invite", { email: p.p.email, personId });
  return send("invite", p.p.email, p.p.name, `/invite/${token}`, { org: p.org.name, inviter: inviterName });
}

/**
 * Ask notifications (see askRecipient): a new ask to the asked team's lead, accepted / done back to the asker.
 * Never in the demo organisation. Errors are logged, never thrown: the write has already happened.
 */
export async function sendAskMail(ctx: Ctx, followUpId: string, event: AskEvent) {
  try {
    if (ctx.org.isDemo) return { sent: false, demo: true };
    const org = ctx.org.id;
    const [h] = await db.select().from(helpRequests).where(and(eq(helpRequests.orgId, org), eq(helpRequests.id, followUpId)));
    // Emails go for help requests about key results (F5); requests about initiatives and tasks reach people in the Inbox.
    if (!h || !h.keyResultId) return { sent: false };
    const [[unit], [kr], ps] = await Promise.all([
      h.toUnitId ? db.select().from(units).where(and(eq(units.orgId, org), eq(units.id, h.toUnitId))) : Promise.resolve([]),
      db.select().from(keyResults).where(and(isNull(keyResults.deletedAt), eq(keyResults.orgId, org), eq(keyResults.id, h.keyResultId))),
      db.select().from(people).where(eq(people.orgId, org)),
    ]);
    if (!kr || (!unit && !h.toPersonId)) return { sent: false };
    const f = { ownerId: h.fromPersonId, text: h.text, dueOn: h.dueOn ?? new Date(h.createdAt).toISOString().slice(0, 10) };
    const to = askRecipient(event, f, unit?.leadId ?? h.toPersonId, ctx.me.id, new Map(ps.map((p) => [p.id, p])));
    if (!to) return { sent: false };
    const team = unit?.name ?? ps.find((p) => p.id === h.toPersonId)?.name ?? "";
    const name = ps.find((p) => p.id === to.id)!.name;
    const asker = ps.find((p) => p.id === f.ownerId)?.name ?? "";
    const due = new Date(`${f.dueOn}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
    const path = event === "sent" ? `/${ctx.org.slug}/home?tab=team${unit ? `&team=${unit.id}` : ""}&open=kr:${kr.id}` : `/${ctx.org.slug}/home?tab=me&open=kr:${kr.id}`;
    const kind = event === "sent" ? "askSent" : event === "accepted" ? "askAccepted" : "askDone";
    const m = renderEmail(ctx.t, kind, { name, asker, by: ctx.me.name, team, text: f.text, kr: kr.title, due }, `${await appUrl()}${path}`, APP_NAME);
    return await sendEmail({ to: to.email, toName: name, ...m });
  } catch (e) {
    console.error("[email] ask notification failed", e);
    return { sent: false };
  }
}
