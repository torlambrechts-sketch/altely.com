/** Integrations (F15, F12): outgoing webhooks to Slack, Teams or any URL, and the public API. */
export const WEBHOOK_KINDS = ["slack", "teams", "generic"] as const;
export type WebhookKind = (typeof WEBHOOK_KINDS)[number];
export const WEBHOOK_EVENTS = ["checkin.created", "status.worsened"] as const;
export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];
export const MAX_WEBHOOKS = 10;

/** A webhook URL must be https and public-looking; Slack and Teams URLs must be their incoming-webhook hosts. */
export function webhookError(kind: WebhookKind, url: string): string | null {
  let u: URL;
  try { u = new URL(url); } catch { return "integrations.err.url"; }
  if (u.protocol !== "https:") return "integrations.err.https";
  if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(u.hostname) || u.hostname.endsWith(".internal") || u.hostname.endsWith(".local")) return "integrations.err.url";
  if (kind === "slack" && u.hostname !== "hooks.slack.com") return "integrations.err.slack";
  if (kind === "teams" && !/(\.webhook\.office\.com|\.logic\.azure\.com)$/.test(u.hostname)) return "integrations.err.teams";
  return null;
}

export const wants = (events: string[], event: string) => events.length === 0 || events.includes(event);

type Data = { keyResult?: { title: string }; value?: number; status?: string; from?: string | null; to?: string; note?: string; by?: string; skipped?: boolean };
/** One line of plain English for chat tools; `status` turns a status key into words. */
export function eventText(event: string, d: Data, status: (s: string) => string): string {
  const kr = d.keyResult?.title ?? "";
  if (event === "status.worsened") return `⚠️ ${kr}: ${d.from ? `${status(d.from)} → ` : ""}${status(d.to ?? "")}${d.by ? ` (${d.by})` : ""}${d.note ? ` · “${d.note}”` : ""}`;
  if (event === "checkin.created") return d.skipped ? `${d.by ?? ""} skipped this week on ${kr}${d.note ? `: “${d.note}”` : ""}` : `${d.by ?? ""} checked in on ${kr}: ${d.value} · ${status(d.status ?? "")}${d.note ? ` · “${d.note}”` : ""}`;
  return `${event}: ${kr}`;
}

/** The request body for each kind of hook. */
export function webhookBody(kind: WebhookKind, event: string, data: Data, text: string, at: string): Record<string, unknown> {
  if (kind === "generic") return { event, at, data };
  return { text };
}
