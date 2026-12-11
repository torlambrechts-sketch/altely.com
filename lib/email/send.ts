import "server-only";
import { appendFile } from "node:fs/promises";
import { APP_NAME } from "@/lib/config";

export type Mail = { to: string; toName?: string; subject: string; html: string; text: string; attachments?: { name: string; content: string }[] };

/**
 * Sends through Brevo's transactional email API (BREVO_API_KEY, EMAIL_FROM = a sender verified in Brevo).
 * Without them nothing is sent: in tests the mail is written to EMAIL_OUTBOX (a JSON-lines file) instead.
 */
export async function sendEmail(m: Mail): Promise<{ sent: boolean; status?: number }> {
  const key = process.env.BREVO_API_KEY, from = process.env.EMAIL_FROM;
  if (!key || !from) {
    if (process.env.EMAIL_OUTBOX) await appendFile(process.env.EMAIL_OUTBOX, JSON.stringify({ ...m, at: Date.now() }) + "\n");
    else console.warn(`[email] not sent (BREVO_API_KEY or EMAIL_FROM missing): ${m.subject} → ${m.to}`);
    return { sent: false };
  }
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: { email: from, name: APP_NAME }, to: [{ email: m.to, ...(m.toName ? { name: m.toName } : {}) }], subject: m.subject, htmlContent: m.html, textContent: m.text, ...(m.attachments?.length ? { attachment: m.attachments.map((a) => ({ name: a.name, content: Buffer.from(a.content).toString("base64") })) } : {}) }),
  });
  if (!r.ok) console.error(`[email] Brevo ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return { sent: r.ok, status: r.status };
}
