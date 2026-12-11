// Data connectors (F15): a key result's value comes from a URL (JSON or CSV), a Jira query or a Linear filter.
// Pure rules here; fetching, tokens and the check-in live in lib/db/connectors.ts.
import { webhookError } from "./integrations";

export const SOURCE_KINDS = ["url", "sheets", "jira", "linear", "hubspot", "salesforce", "initiatives"] as const;
export type SourceKind = (typeof SOURCE_KINDS)[number];
export const ISSUE_MEASURES = ["done", "percent"] as const;
/** HubSpot deals: how many match, or the sum of their amount. */
export const DEAL_MEASURES = ["count", "sum"] as const;
/** slack = the bot for /checkin (site holds the Slack team id). */
export const CONNECTION_KINDS = ["jira", "linear", "hubspot", "salesforce", "slack"] as const;
/** Source kinds that need a connection in Settings › Integrations. */
export const NEEDS_CONNECTION: readonly SourceKind[] = ["jira", "linear", "hubspot", "salesforce"];
/** What the measure field holds per kind: a JSON path / CSV column, a cell, a pick list, or nothing. */
export const measureKind = (k: SourceKind) => (k === "url" ? "path" : k === "sheets" ? "cell" : k === "hubspot" ? "deals" : k === "jira" || k === "linear" ? "issues" : "none");

/** What is wrong with a source, as a strings key, or null. */
export function sourceError(kind: SourceKind, query: string, measure: string): string | null {
  const q = query.trim();
  if (kind === "initiatives") return null;
  if (!q || q.length > 500) return "connectors.err.query";
  if (kind === "url") return webhookError("generic", q) ? "connectors.err.url" : measure.length > 100 ? "connectors.err.path" : null;
  if (kind === "sheets") return !sheetsCsvUrl(q) ? "connectors.err.sheets" : !/^[A-Z]{1,3}[1-9]\d{0,5}$/.test(measure.trim().toUpperCase()) ? "connectors.err.cell" : null;
  if (kind === "salesforce") return /^select\s/i.test(q) ? null : "connectors.err.soql";
  if (kind === "hubspot") return !parseHubspot(q) ? "connectors.err.hubspot" : (DEAL_MEASURES as readonly string[]).includes(measure) ? null : "connectors.err.measure";
  if (!(ISSUE_MEASURES as readonly string[]).includes(measure)) return "connectors.err.measure";
  if (kind === "linear" && !parseLinear(q)) return "connectors.err.linear";
  return null;
}

/** Jira site must be https://<name>.atlassian.net (or a custom https host); never a private address. */
export function siteError(site: string): string | null {
  return webhookError("generic", site) ? "connectors.err.site" : null;
}

/** A Linear filter "team:ENG label:Q3 project:Launch" → a GraphQL IssueFilter. At least a team, label or project. */
export function parseLinear(q: string): Record<string, unknown> | null {
  const f: Record<string, unknown> = {};
  for (const m of q.matchAll(/(team|label|project):("([^"]+)"|\S+)/g)) {
    const v = m[3] ?? m[2]!;
    if (m[1] === "team") f.team = { key: { eq: v } };
    if (m[1] === "label") f.labels = { name: { eq: v } };
    if (m[1] === "project") f.project = { name: { eq: v } };
  }
  return Object.keys(f).length ? f : null;
}

/** A number from a response body: JSON with a dotted path (items.0.total; empty = the body itself), or CSV (the named column, else the last number, of the last row). */
export function readValue(body: string, path: string): number | null {
  const num = (x: unknown) => { const n = typeof x === "number" ? x : typeof x === "string" ? Number(x.replace(/[, %]/g, "")) : NaN; return Number.isFinite(n) ? n : null; };
  const text = body.trim();
  if (text.startsWith("{") || text.startsWith("[")) {
    try {
      let v: unknown = JSON.parse(text);
      for (const k of path.split(".").filter(Boolean)) v = v && typeof v === "object" ? (v as Record<string, unknown>)[k] : undefined;
      return num(v);
    } catch { return null; }
  }
  const rows = text.split(/\r?\n/).filter((l) => l.trim()).map((l) => l.split(","));
  if (!rows.length) return null;
  const last = rows[rows.length - 1]!;
  const col = path ? rows[0]!.findIndex((h) => h.trim().toLowerCase() === path.toLowerCase()) : -1;
  if (col >= 0) return rows.length > 1 ? num(last[col]) : null;
  for (let i = last.length - 1; i >= 0; i--) { const n = num(last[i]); if (n !== null) return n; }
  return null;
}

/** Issues to a key result value: the count done, or the share done (0 when there are none). */
export const issueValue = (measure: string, done: number, total: number) => (measure === "percent" ? (total ? Math.round((done / total) * 100) : 0) : done);

/** The demo org never calls out: the next value moves a little towards the target. */
export const demoNext = (last: number, target: number) => {
  const next = last + (target - last) * 0.1;
  return Number.isInteger(last) && Number.isInteger(target) ? (Math.round(next) === last && last !== target ? last + Math.sign(target - last) : Math.round(next)) : Math.round(next * 100) / 100;
};

/** Progress source "initiatives" (F4): the value sits where the weighted share of linked work done puts it between start and target. */
export const valueFromWork = (start: number, target: number, done: number) => Math.round((start + ((target - start) * done) / 100) * 100) / 100;

/** A Google Sheets link → its CSV export (the tab in gid=, else the first). The sheet must be shared "anyone with the link". */
export function sheetsCsvUrl(url: string): string | null {
  const m = /^https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]{10,})/.exec(url.trim());
  if (!m) return null;
  const gid = /[#&?]gid=(\d+)/.exec(url)?.[1];
  return `https://docs.google.com/spreadsheets/d/${m[1]}/export?format=csv${gid ? `&gid=${gid}` : ""}`;
}

/** The number in a cell ("B2") of CSV text, or null. */
export function cellValue(csv: string, ref: string): number | null {
  const m = /^([A-Z]+)(\d+)$/.exec(ref.trim().toUpperCase()); if (!m) return null;
  const col = [...m[1]!].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
  const row = csv.split(/\r?\n/)[Number(m[2]) - 1]; if (row === undefined) return null;
  const cells: string[] = []; let cell = "", q = false;
  for (const ch of row) { if (ch === '"') q = !q; else if (ch === "," && !q) { cells.push(cell); cell = ""; } else cell += ch; }
  cells.push(cell);
  const n = Number((cells[col] ?? "").replace(/[\s,%€$£]/g, ""));
  return cells[col] !== undefined && cells[col]!.trim() !== "" && Number.isFinite(n) ? n : null;
}

/** A HubSpot deal filter "dealstage:closedwon pipeline:default" → search filters (all must match). */
export function parseHubspot(q: string): { propertyName: string; operator: "EQ"; value: string }[] | null {
  const f = [...q.matchAll(/([a-z_][a-z0-9_]*):("([^"]+)"|\S+)/gi)].map((m) => ({ propertyName: m[1]!.toLowerCase(), operator: "EQ" as const, value: m[3] ?? m[2]! }));
  return f.length ? f : null;
}

/** A Salesforce query result → a number: the first number in the first record (an aggregate such as SUM(Amount)), else the record count. */
export function salesforceValue(j: { totalSize?: number; records?: Record<string, unknown>[] }): number {
  const r = j.records?.[0];
  if (r) for (const [k, v] of Object.entries(r)) if (k !== "attributes" && typeof v === "number") return v;
  return j.totalSize ?? 0;
}

/** F15: a synced value is stale when syncing has failed and the last good sync (or the setup) is 7 or more days old. */
export function isStale(s: { lastError: string; lastOkAt: Date | string | null; createdAt: Date | string }, now: Date): boolean {
  if (!s.lastError) return false;
  const since = new Date(s.lastOkAt ?? s.createdAt).getTime();
  return now.getTime() - since >= 7 * 86400000;
}
