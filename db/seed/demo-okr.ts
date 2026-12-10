// Northwind demo OKRs and 8 weeks of check-ins. Demo data only.
// Each key result's `weeks` is its status over the last 8 weeks, oldest first:
// o = on track, r = at risk, x = off track, - = no check-in that week. The last letter is this week.
// Values rise in a straight line from `start` to `now`; `note` is this week's (or the latest) check-in note.
import type { KrFormat } from "../../lib/domain/enums";

export type DemoKr = { key: string; title: string; owner: string; contributors?: string[]; format: KrFormat; start: number; target: number; now: number; weeks: string; note?: string; score?: number; scoreReason?: string };
export type DemoObjective = { unit: string; title: string; owner: string; supports?: string; pillar?: string; decision?: "done" | "carry" | "drop"; learning?: string; /** Added this many weeks into the period (flagged "added late", F1); else created in planning. */ addedWeek?: number; krs: DemoKr[] };

export const DEMO_OKRS: DemoObjective[] = [
  // ── Company (Northwind Group) ──
  { unit: "u1", title: "Grow in DACH", owner: "TL", pillar: "grow", krs: [
    { key: "rev-de", title: "German revenue", owner: "MO", contributors: ["PW"], format: "currency", start: 0, target: 4_200_000, now: 2_900_000, weeks: "rrrrrrxx", note: "Two of three German key results wait on the MDR partner offer." },
    { key: "pipe", title: "Partner-sourced pipeline", owner: "EB", format: "currency", start: 0, target: 3_000_000, now: 1_700_000, weeks: "ooorrrrr" },
    { key: "logos", title: "New logos in DACH", owner: "TL", contributors: ["PW"], format: "count", start: 0, target: 12, now: 7, weeks: "rrooooo-" },
  ] },
  { unit: "u1", title: "Best-in-class security operations", owner: "SO", pillar: "secure", krs: [
    { key: "mttr", title: "Median response time", owner: "SO", contributors: ["ES", "RA"], format: "minutes", start: 60, target: 30, now: 38, weeks: "rroooo-o", note: "Down 3 minutes; new triage playbook live for P1 alerts." },
    { key: "auto", title: "Alerts handled automatically", owner: "ES", format: "percent", start: 20, target: 70, now: 62, weeks: "rroooooo" },
    { key: "bundles", title: "Customers on managed bundles", owner: "LV", contributors: ["KN"], format: "count", start: 0, target: 40, now: 30, weeks: "ooooooo-" },
  ] },
  { unit: "u1", title: "A great place to work", owner: "IL", pillar: "people", krs: [
    { key: "hires", title: "Hiring plan filled", owner: "IL", format: "count", start: 0, target: 25, now: 14, weeks: "rrrooooo" },
    { key: "attrition", title: "Regretted attrition", owner: "IL", format: "percent", start: 12, target: 6, now: 8, weeks: "ooooorrr" },
  ] },
  { unit: "u1", title: "Healthy margins", owner: "JH", pillar: "ops", krs: [
    { key: "margin", title: "Gross margin", owner: "JH", format: "percent", start: 38, target: 45, now: 42, weeks: "rrrroooo" },
    { key: "cash", title: "Cash conversion", owner: "HS", format: "percent", start: 70, target: 90, now: 78, weeks: "oorrrrr-" },
  ] },

  // ── Departments and teams ──
  { unit: "u2", title: "Build the DACH sales engine", owner: "MO", supports: "rev-de", krs: [
    { key: "dach-pipe", title: "Qualified pipeline in DACH", owner: "MO", format: "currency", start: 0, target: 6_000_000, now: 3_100_000, weeks: "ooorrrrr" },
    { key: "refs", title: "German customer references", owner: "EB", format: "count", start: 0, target: 4, now: 1, weeks: "rrrrrxxx", note: "Still no German bundle reference we can name." },
  ] },
  { unit: "u7", title: "Win our first German partners", owner: "PW", supports: "rev-de", krs: [
    { key: "hamburg", title: "Hamburg partners signed", owner: "PW", contributors: ["EB"], format: "count", start: 0, target: 3, now: 1, weeks: "oooorrr-", note: "HanseNet waits for the MDR plan before signing." },
    { key: "de-pipe", title: "Partner pipeline", owner: "EB", contributors: ["PW"], format: "currency", start: 0, target: 1_200_000, now: 500_000, weeks: "ooorrrrr", note: "Two new partner deals in the pipe; HanseNet waits for the MDR plan." },
    { key: "de-eng", title: "German-speaking engineers in place", owner: "KN", contributors: ["HS"], format: "count", start: 0, target: 5, now: 3, weeks: "rrrooooo", note: "Two offers out; both start in January." },
  ] },
  { unit: "u3", title: "A faster, calmer SOC", owner: "SO", supports: "mttr", krs: [
    { key: "p1", title: "P1 alerts triaged within 15 minutes", owner: "RA", format: "percent", start: 60, target: 95, now: 88, weeks: "rooooooo", note: "Best week yet: 91% on the night shift." },
    { key: "playbooks", title: "Automation playbooks live", owner: "ES", format: "count", start: 0, target: 20, now: 15, weeks: "oooooooo" },
  ] },
  { unit: "u4", title: "Deliver bundles on time", owner: "LV", addedWeek: 3, supports: "bundles", krs: [
    { key: "onboard", title: "Onboarding on time", owner: "LV", format: "percent", start: 70, target: 95, now: 84, weeks: "rrrrrooo" },
    { key: "csat", title: "Service desk satisfaction", owner: "KN", format: "percent", start: 80, target: 92, now: 86, weeks: "ooorrrr-" },
  ] },
  { unit: "u5", title: "Margin discipline", owner: "JH", supports: "margin", krs: [
    { key: "forecast", title: "Forecast accuracy", owner: "HS", format: "percent", start: 85, target: 97, now: 93, weeks: "oooooooo" },
  ] },
  { unit: "u6", title: "Hire and keep the best", owner: "IL", supports: "hires", krs: [
    { key: "offers", title: "Offers accepted", owner: "IL", format: "count", start: 0, target: 25, now: 13, weeks: "rrrrrooo" },
    { key: "onb-nps", title: "Onboarding NPS", owner: "IL", format: "count", start: 20, target: 60, now: 44, weeks: "ooooooo-" },
  ] },
];

/** Follow-ups on the German key results. `dueIn` is days from today (negative = overdue); `to` is the asked unit. */
export const DEMO_FOLLOW_UPS: { kr: string; kind: "action" | "ask"; text: string; owner: string; to?: string; dueIn: number; status: "open" | "accepted" | "done" }[] = [
  { kr: "hamburg", kind: "ask", text: "MDR partner offer we can show HanseNet", owner: "PW", to: "u3", dueIn: -2, status: "open" },
  { kr: "hamburg", kind: "action", text: "Send HanseNet the signed MDR plan", owner: "PW", dueIn: 2, status: "open" },
  { kr: "de-pipe", kind: "action", text: "Book partner days in Munich and Hamburg", owner: "EB", dueIn: 5, status: "open" },
  { kr: "de-pipe", kind: "action", text: "Partner deck in German", owner: "EB", dueIn: -3, status: "done" },
  { kr: "refs", kind: "ask", text: "A bundle customer in Germany willing to be named", owner: "EB", to: "u4", dueIn: 4, status: "accepted" },
  { kr: "de-eng", kind: "ask", text: "Two SOC engineers for German-speaking on-call", owner: "KN", to: "u8", dueIn: 6, status: "open" },
];

/** Last quarter (Q1 FY27, closed): what Northwind set out to do and where it ended. `weeks` covers all 13 weeks; the last letter is the final week. */
export const DEMO_HISTORY: DemoObjective[] = [
  { unit: "u1", title: "Open the DACH market", owner: "TL", pillar: "grow", decision: "done", learning: "Partners open doors faster than cold outreach.", krs: [
    { key: "h-first", title: "First German customers", owner: "MO", contributors: ["PW"], format: "count", start: 0, target: 5, now: 4, weeks: "ooooorrrrrroo", note: "Four signed; the fifth moved to January." },
    { key: "h-entity", title: "German entity and bank in place", owner: "JH", format: "count", start: 0, target: 1, now: 1, weeks: "oooooooooooo-" },
  ] },
  { unit: "u1", title: "Secure by default", owner: "SO", pillar: "secure", decision: "done", learning: "Every new customer starts with MFA; three legacy accounts are the gap.", krs: [
    { key: "h-mttr", title: "Median response time", owner: "SO", contributors: ["RA"], format: "minutes", start: 75, target: 60, now: 60, weeks: "rrroooooooooo", note: "Hit 60 minutes in the last week of the quarter." },
    { key: "h-mfa", title: "Customers with MFA everywhere", owner: "ES", format: "percent", start: 40, target: 90, now: 81, weeks: "oooorrrrrrxxr", score: 0.8, scoreReason: "The three accounts left signed MFA plans for January." },
  ] },
  { unit: "u1", title: "Engaged teams", owner: "IL", pillar: "people", decision: "drop", learning: "eNPS moves slowly; we track it as a health metric instead.", krs: [
    { key: "h-enps", title: "Employee NPS", owner: "IL", format: "count", start: 10, target: 30, now: 24, weeks: "ooooooorrrrrr" },
  ] },
  { unit: "u3", title: "Stand up a 24/7 SOC", owner: "SO", supports: "h-mttr", decision: "done", learning: "Hiring from our own service desk filled the night shift fastest.", krs: [
    { key: "h-night", title: "Night shift fully staffed", owner: "RA", format: "count", start: 0, target: 6, now: 6, weeks: "rrrrooooooooo" },
  ] },
  { unit: "u7", title: "Map the German partner market", owner: "PW", supports: "h-first", decision: "done", learning: "Hamburg is the strongest partner market; six partners want a second meeting.", krs: [
    { key: "h-talks", title: "Partner conversations held", owner: "PW", contributors: ["EB"], format: "count", start: 0, target: 20, now: 22, weeks: "ooooooooooooo", note: "22 conversations; 6 want a second meeting." },
  ] },
  { unit: "u4", title: "Bundles ready to sell", owner: "LV", supports: "h-first", decision: "done", learning: "Three bundles were enough; customers asked for the security one first.", krs: [
    { key: "h-bundles", title: "Bundles launched", owner: "LV", contributors: ["KN"], format: "count", start: 0, target: 3, now: 3, weeks: "oooorrrrooooo" },
  ] },
];
