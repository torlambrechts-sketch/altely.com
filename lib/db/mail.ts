import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { orgs, people } from "@/db/schema";
import { getStrings } from "./context";
import { issueToken, appUrl } from "./tokens";
import { renderEmail } from "@/lib/email/render";
import { sendEmail } from "@/lib/email/send";
import { APP_NAME } from "@/lib/config";

async function send(kind: "invite" | "reset" | "verify", to: string, name: string, path: string, vars: Record<string, string>) {
  const t = await getStrings("");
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
