import "server-only";
import { UI } from "@/lib/strings";
// Data connectors (F15): fetch a key result's value from a URL, Jira or Linear and record it as this week's check-in
// by the key result's owner. Tokens are AES-256-GCM encrypted with a key derived from UNDO_SECRET. The demo org never calls out.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { connections, krSources, keyResults, checkIns, orgs, initiatives, krInitiatives, tasks } from "@/db/schema";
import { ctxForPerson, type Ctx } from "./context";
import { checkInWith } from "./checkInCore";
import { readValue, issueValue, parseLinear, demoNext, valueFromWork, sheetsCsvUrl, cellValue, parseHubspot, salesforceValue } from "@/lib/domain/connectors";
import { workDone } from "@/lib/domain/initiatives";
import { taskCounts } from "@/lib/domain/tasks";
import { fill } from "@/lib/domain/format";

const KEY = () => createHash("sha256").update(`${process.env.UNDO_SECRET ?? "dev-secret"}:connections`).digest();
export function encrypt(s: string) {
  const iv = randomBytes(12); const c = createCipheriv("aes-256-gcm", KEY(), iv);
  const enc = Buffer.concat([c.update(s, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64")).join(".");
}
export function decrypt(s: string) {
  const [iv, tag, enc] = s.split(".").map((x) => Buffer.from(x, "base64"));
  const d = createDecipheriv("aes-256-gcm", KEY(), iv!); d.setAuthTag(tag!);
  return Buffer.concat([d.update(enc!), d.final()]).toString("utf8");
}

type Source = typeof krSources.$inferSelect;
const NAMES: Record<string, string> = { url: "a URL", sheets: "Google Sheets", jira: "Jira", linear: "Linear", hubspot: "HubSpot", salesforce: "Salesforce", initiatives: "initiatives" };
const get = async (url: string, init: RequestInit = {}) => {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(8000), redirect: init.redirect ?? "error" });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r;
};

async function jiraCount(c: typeof connections.$inferSelect, jql: string) {
  const r = await get(`${c.site.replace(/\/$/, "")}/rest/api/3/search/approximate-count`, { method: "POST",
    headers: { "content-type": "application/json", accept: "application/json", authorization: `Basic ${Buffer.from(`${c.account}:${decrypt(c.tokenEnc)}`).toString("base64")}` },
    body: JSON.stringify({ jql }) });
  return Number(((await r.json()) as { count?: number }).count ?? 0);
}

async function linearIssues(c: typeof connections.$inferSelect, filter: Record<string, unknown>) {
  const r = await get("https://api.linear.app/graphql", { method: "POST",
    headers: { "content-type": "application/json", authorization: decrypt(c.tokenEnc) },
    body: JSON.stringify({ query: "query($f: IssueFilter) { issues(filter: $f, first: 250) { nodes { state { type } } } }", variables: { f: filter } }) });
  const j = (await r.json()) as { data?: { issues?: { nodes: { state: { type: string } }[] } }; errors?: { message: string }[] };
  if (j.errors?.length) throw new Error(j.errors[0]!.message);
  const nodes = j.data?.issues?.nodes ?? [];
  return { done: nodes.filter((n) => n.state.type === "completed").length, total: nodes.filter((n) => n.state.type !== "canceled").length };
}

/** Fetch the current value of a source. Throws a short message on failure. */
export async function fetchValue(orgId: string, isDemo: boolean, s: Source, target: number, last: number, start = 0): Promise<number> {
  if (s.kind === "initiatives") {
    // AC68: only this source lets tasks move a key result; the counts come from the initiatives' tasks (F19).
    const linked = await db.select({ id: initiatives.id, status: initiatives.status, weight: krInitiatives.weight }).from(krInitiatives)
      .innerJoin(initiatives, eq(initiatives.id, krInitiatives.initiativeId)).where(and(eq(krInitiatives.orgId, orgId), eq(krInitiatives.keyResultId, s.keyResultId)));
    const ts = await db.select({ initiativeId: tasks.initiativeId, status: tasks.status }).from(tasks).where(eq(tasks.orgId, orgId));
    const ws = linked.map((w) => { const c = taskCounts(ts.filter((x) => x.initiativeId === w.id)); return { status: w.status, weight: w.weight, tasksOpen: c.open, tasksDone: c.done }; });
    const done = workDone(ws); if (done === null) throw new Error(UI["connectors.err.noInitiatives"] ?? "");
    return valueFromWork(start, target, done);
  }
  if (isDemo) return demoNext(last, target);
  if (s.kind === "url") {
    const v = readValue(await (await get(s.query, { headers: { accept: "application/json, text/csv, text/plain" } })).text(), s.measure);
    if (v === null) throw new Error("No number found at that path");
    return v;
  }
  if (s.kind === "sheets") {
    const v = cellValue(await (await get(sheetsCsvUrl(s.query)!, { redirect: "follow" })).text(), s.measure);
    if (v === null) throw new Error(`No number in cell ${s.measure.toUpperCase()}`);
    return v;
  }
  const [c] = await db.select().from(connections).where(and(eq(connections.orgId, orgId), eq(connections.kind, s.kind as "jira")));
  if (!c) throw new Error(`Connect ${NAMES[s.kind] ?? s.kind} in Settings › Integrations first`);
  if (s.kind === "hubspot") {
    const filters = parseHubspot(s.query); if (!filters) throw new Error("Bad HubSpot filter");
    const r = await get("https://api.hubapi.com/crm/v3/objects/deals/search", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${decrypt(c.tokenEnc)}` },
      body: JSON.stringify({ filterGroups: [{ filters }], properties: ["amount"], limit: 100 }) });
    const j = (await r.json()) as { total?: number; results?: { properties?: { amount?: string | null } }[] };
    return s.measure === "sum" ? (j.results ?? []).reduce((n, d) => n + (Number(d.properties?.amount) || 0), 0) : j.total ?? 0;
  }
  if (s.kind === "salesforce") {
    const r = await get(`${c.site}/services/data/v60.0/query?q=${encodeURIComponent(s.query)}`, { headers: { authorization: `Bearer ${decrypt(c.tokenEnc)}`, accept: "application/json" } });
    return salesforceValue((await r.json()) as { totalSize?: number; records?: Record<string, unknown>[] });
  }
  if (s.kind === "jira") {
    const total = await jiraCount(c, s.query);
    const done = await jiraCount(c, `(${s.query}) AND statusCategory = Done`);
    return issueValue(s.measure, done, total);
  }
  const f = parseLinear(s.query); if (!f) throw new Error("Bad Linear filter");
  const { done, total } = await linearIssues(c, f);
  return issueValue(s.measure, done, total);
}

/** Sync one key result: fetch, then check in as the key result's owner (confidence carried from the last check-in). */
export async function syncSource(s: Source): Promise<{ ok: boolean; message: string; undo?: string }> {
  const [kr] = await db.select().from(keyResults).where(and(isNull(keyResults.deletedAt), eq(keyResults.id, s.keyResultId)));
  const [org] = await db.select().from(orgs).where(eq(orgs.id, s.orgId));
  if (!kr || !org) return { ok: false, message: "" };
  const [last] = await db.select().from(checkIns).where(eq(checkIns.keyResultId, kr.id)).orderBy(desc(checkIns.week)).limit(1);
  let value: number;
  try { value = await fetchValue(org.id, !!org.isDemo, s, kr.target, last?.value ?? kr.startValue, kr.startValue); }
  catch (e) {
    const msg = (e instanceof Error ? e.message : String(e)).slice(0, 200);
    await db.update(krSources).set({ lastError: msg, lastAt: new Date() }).where(eq(krSources.id, s.id));
    return { ok: false, message: msg };
  }
  const ctx: Ctx | null = kr.ownerId ? await ctxForPerson(org.id, kr.ownerId, "sync") : null;
  if (!ctx) { const msg = UI["connectors.err.noOwner"] ?? ""; await db.update(krSources).set({ lastError: msg, lastAt: new Date() }).where(eq(krSources.id, s.id)); return { ok: false, message: msg }; }
  const label = NAMES[s.kind] ?? s.kind;
  const r = await checkInWith(ctx, kr.id, { value, confidence: last?.confidence ?? 5, note: fill(ctx.t["connectors.note"] ?? "Synced from {source}", { source: label }) });
  await db.update(krSources).set({ lastValue: value, lastAt: new Date(), lastError: r.ok ? "" : r.message, ...(r.ok ? { lastOkAt: new Date() } : {}) }).where(eq(krSources.id, s.id));
  return r.ok ? { ok: true, message: r.message, undo: r.undo } : { ok: false, message: r.message };
}

/** The daily job: sync every source. */
export async function syncAll() {
  const all = await db.select().from(krSources);
  let ok = 0;
  for (const s of all) if ((await syncSource(s)).ok) ok++;
  return { sources: all.length, synced: ok };
}

/** Settings › Integrations: which tools are connected (never the token). */
export async function connectionList(ctx: Ctx) {
  return (await db.select().from(connections).where(eq(connections.orgId, ctx.org.id))).map((c) => ({ kind: c.kind, site: c.site, account: c.account }));
}
