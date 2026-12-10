// Data connectors (F15): a key result's value comes from a URL (JSON or CSV), a Jira query or a Linear filter.
// Pure rules here; fetching, tokens and the check-in live in lib/db/connectors.ts.
import { webhookError } from "./integrations";

export const SOURCE_KINDS = ["url", "jira", "linear", "initiatives"] as const;
export type SourceKind = (typeof SOURCE_KINDS)[number];
export const ISSUE_MEASURES = ["done", "percent"] as const;
export const CONNECTION_KINDS = ["jira", "linear"] as const;

/** What is wrong with a source, as a strings key, or null. */
export function sourceError(kind: SourceKind, query: string, measure: string): string | null {
  const q = query.trim();
  if (kind === "initiatives") return null;
  if (!q || q.length > 500) return "connectors.err.query";
  if (kind === "url") return webhookError("generic", q) ? "connectors.err.url" : measure.length > 100 ? "connectors.err.path" : null;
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
