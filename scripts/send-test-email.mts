// Sends one test email through Brevo with the app's layout and text.
// Usage: BREVO_API_KEY=… EMAIL_FROM=… npm run email:test -- you@example.com
import { client } from "../db/client";
import { renderEmail } from "../lib/email/render";

const to = process.argv[2];
const key = process.env.BREVO_API_KEY, from = process.env.EMAIL_FROM;
if (!to || !key || !from) throw new Error("Usage: BREVO_API_KEY=… EMAIL_FROM=… npm run email:test -- you@example.com");
const t = Object.fromEntries((await client.execute("select key, text from ui_strings where org_id is null")).rows.map((r) => [String(r.key), String(r.text)]));
const app = process.env.NEXT_PUBLIC_APP_NAME || "Betelos";
const m = renderEmail(t, "reset", { name: to.split("@")[0]! }, `${process.env.APP_URL ?? "https://example.com"}/reset-password/test-only`, app);
const r = await fetch("https://api.brevo.com/v3/smtp/email", {
  method: "POST",
  headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
  body: JSON.stringify({ sender: { email: from, name: process.env.EMAIL_FROM_NAME || app }, to: [{ email: to }], subject: `[Test] ${m.subject}`, htmlContent: m.html, textContent: m.text }),
});
console.log("Brevo", r.status, (await r.text()).slice(0, 200));
client.close();
