// Email layout. Emails cannot use CSS variables, so colours are inlined here (see docs/hardcoded.md).
import { fill } from "@/lib/domain/format";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Builds subject, HTML and text for an email whose words all come from ui_strings (`email.<kind>.*`). */
export function renderEmail(t: Record<string, string>, kind: string, vars: Record<string, string | number>, link: string, appName: string) {
  const get = (k: string) => fill(t[`email.${kind}.${k}`] ?? "", { ...vars, app: appName });
  const subject = get("subject");
  const paragraphs = [get("body1"), get("body2")].filter(Boolean);
  const button = get("button");
  const footer = fill(t["email.footer"] ?? "", { app: appName });
  const html = `<!doctype html><html><body style="margin:0;background:#F6F7FA;font-family:'Source Sans 3',Segoe UI,Arial,sans-serif;color:#14142B">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="background:#FFFFFF;border:1px solid #E3E5EC;border-radius:12px">
<tr><td style="background:#0000A0;border-radius:12px 12px 0 0;padding:20px 28px;color:#FFFFFF;font-size:20px;font-weight:800">${esc(appName)}</td></tr>
<tr><td style="padding:28px">
<h1 style="margin:0 0 12px;font-size:22px">${esc(subject)}</h1>
${paragraphs.map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.55;color:#2E2E45">${esc(p)}</p>`).join("")}
<p style="margin:22px 0"><a href="${esc(link)}" style="display:inline-block;background:#0000A0;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:15px;padding:12px 22px;border-radius:8px">${esc(button)}</a></p>
<p style="margin:0;font-size:13px;color:#46465A">${esc(t["email.linkHint"] ?? "")}<br><a href="${esc(link)}" style="color:#0000A0;word-break:break-all">${esc(link)}</a></p>
</td></tr></table>
<p style="margin:16px 0 0;font-size:12px;color:#46465A">${esc(footer)}</p>
</td></tr></table></body></html>`;
  const text = [subject, "", ...paragraphs, "", `${button}: ${link}`, "", footer].join("\n");
  return { subject, html, text };
}
