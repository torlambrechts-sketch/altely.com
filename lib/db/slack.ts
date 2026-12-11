import "server-only";
// Slack inline check-ins (F15): POST /api/slack/command handles "/checkin". Requests are signed with SLACK_SIGNING_SECRET;
// the Slack workspace (team id) maps to the org through its Slack connection (bot token), the Slack user to a person by email.
import { createHmac, timingSafeEqual } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { connections, people } from "@/db/schema";
import { ctxForPerson } from "./context";
import { decrypt } from "./connectors";
import { load } from "./home";
import { checkInWith } from "./checkInCore";
import { dueFor } from "@/lib/domain/okr";
import { parseSlackCommand, slackList } from "@/lib/domain/slack";

/** Slack's v0 signature over "v0:<timestamp>:<body>"; requests older than five minutes are refused. */
export function slackSignatureOk(secret: string, ts: string | null, body: string, sig: string | null, now = Date.now()) {
  if (!ts || !sig || Math.abs(now / 1000 - Number(ts)) > 300) return false;
  const want = Buffer.from(`v0=${createHmac("sha256", secret).update(`v0:${ts}:${body}`).digest("hex")}`);
  const got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got);
}

const reply = (text: string) => ({ response_type: "ephemeral" as const, text });

export async function slackCommand(form: URLSearchParams, lookupEmail?: (token: string, userId: string) => Promise<string | null>) {
  const team = form.get("team_id") ?? "", user = form.get("user_id") ?? "";
  const [c] = await db.select().from(connections).where(and(eq(connections.kind, "slack"), eq(connections.site, team)));
  if (!c) return reply("This Slack workspace is not connected to Altely yet. An admin connects it in Settings › Integrations.");
  const email = await (lookupEmail ?? usersInfoEmail)(decrypt(c.tokenEnc), user);
  const [p] = email ? await db.select().from(people).where(and(eq(people.orgId, c.orgId), eq(people.email, email.toLowerCase()))) : [];
  const ctx = p ? await ctxForPerson(c.orgId, p.id, "slack") : null;
  if (!ctx) return reply("Your Slack email does not match a person in Altely.");
  const d = await load(ctx);
  const mine = d.krs.filter((k) => k.ownerId === p!.id);
  const due = new Set(dueFor(p!.id, mine, d.ci, d.week).map((k) => k.id));
  const rows = mine.map(d.row);
  const list = slackList(rows.map((r) => ({ title: r.title, valueText: r.valueText, targetText: r.targetText ?? "", due: due.has(r.id) })));
  const cmd = parseSlackCommand(form.get("text") ?? "");
  if (cmd.kind === "list") return reply(list ? `Your key results:\n${list}\nCheck in with /checkin <number> <value> [confidence 1–10] [one sentence].` : "You own no key results this period.");
  if (cmd.kind !== "checkin") return reply("Use /checkin to list your key results, then /checkin <number> <value> [confidence 1–10] [one sentence], e.g. /checkin 2 14 7 Two more playbooks live.");
  const k = rows[cmd.n - 1];
  if (!k) return reply(`There is no key result ${cmd.n}. ${list ? `Yours:\n${list}` : ""}`);
  const last = d.ciRaw.filter((x) => x.keyResultId === k.id).sort((a, b) => b.week.localeCompare(a.week))[0];
  const r = await checkInWith(ctx, k.id, { value: cmd.value, confidence: cmd.confidence ?? last?.confidence ?? 5, note: cmd.note || "Checked in from Slack" });
  return reply(r.ok ? `${r.message}. Undo it in Altely if it was a mistake.` : r.message);
}

async function usersInfoEmail(token: string, userId: string): Promise<string | null> {
  const r = await fetch(`https://slack.com/api/users.info?user=${encodeURIComponent(userId)}`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(5000) }).catch(() => null);
  if (!r) return null;
  const j = (await r.json().catch(() => ({}))) as { ok?: boolean; user?: { profile?: { email?: string } } };
  return j.ok ? j.user?.profile?.email ?? null : null;
}
