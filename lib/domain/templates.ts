// OKR library (F17): templates by function and by priority type. Each holds an objective, 3–4 key results with suggested
// metrics (start at 0: the team sets its own baseline) and suggested initiatives. Product data; no editing in the MVP.
import type { KrFormat, KrDirection } from "./enums";

/** "ours" = templates the organisation saved from its own objectives (F17). */
export const TEMPLATE_FUNCTIONS = ["sales", "product", "engineering", "success", "people", "finance", "operations", "ours"] as const;
export const TEMPLATE_PRIORITIES = ["revenue", "market", "retention", "certification"] as const;
export type TemplateKr = { title: string; format: KrFormat; target: number; start?: number; direction?: KrDirection };
export type OkrTemplate = { id: string; title: string; fn: (typeof TEMPLATE_FUNCTIONS)[number]; priority: (typeof TEMPLATE_PRIORITIES)[number] | null; krs: TemplateKr[]; initiatives: string[];
  /** Org templates: published to everyone, or a draft only its owner and admins see. */ published?: boolean; canPublish?: boolean };

export const TEMPLATES: OkrTemplate[] = [
  { id: "sales-pipeline", title: "Build a predictable sales pipeline", fn: "sales", priority: "revenue", krs: [
    { title: "Qualified pipeline created", format: "currency", target: 2_000_000 }, { title: "Win rate on qualified deals", format: "percent", target: 30 },
    { title: "Deals with a mutual close plan", format: "percent", target: 80 }], initiatives: ["Weekly pipeline review", "Close plan template in the CRM"] },
  { id: "sales-new-market", title: "Win our first customers in a new market", fn: "sales", priority: "market", krs: [
    { title: "Signed customers in the market", format: "count", target: 5 }, { title: "Partners signed", format: "count", target: 3 },
    { title: "Qualified pipeline in the market", format: "currency", target: 1_000_000 }], initiatives: ["Local partner programme", "Localised pitch deck and pricing"] },
  { id: "product-activation", title: "Make new customers successful in their first week", fn: "product", priority: "retention", krs: [
    { title: "New accounts activated within 7 days", format: "percent", target: 70 }, { title: "Median time to first value", format: "minutes", target: 30, start: 120, direction: "decrease" },
    { title: "Onboarding steps completed without support", format: "percent", target: 85 }], initiatives: ["Guided setup checklist", "In-app tips for the first three tasks"] },
  { id: "product-discovery", title: "Ship what customers value most", fn: "product", priority: null, krs: [
    { title: "Customer interviews held", format: "count", target: 30 }, { title: "Shipped features used weekly by 20% of accounts", format: "count", target: 3 },
    { title: "Features retired that nobody used", format: "count", target: 2 }], initiatives: ["Monthly customer council", "Usage tracking per feature"] },
  { id: "eng-reliability", title: "A platform customers can rely on", fn: "engineering", priority: "retention", krs: [
    { title: "Monthly uptime", format: "percent", target: 99.9, start: 99.5 }, { title: "Median time to restore service", format: "minutes", target: 30, start: 90, direction: "decrease" },
    { title: "Incidents with a post-mortem within 5 days", format: "percent", target: 100 }], initiatives: ["On-call runbooks", "Error budget policy"] },
  { id: "eng-speed", title: "Ship small changes safely every day", fn: "engineering", priority: null, krs: [
    { title: "Deploys per week", format: "count", target: 25 }, { title: "Change failure rate", format: "percent", target: 10, start: 25, direction: "decrease" },
    { title: "Median lead time from merge to production", format: "minutes", target: 60, start: 480, direction: "decrease" }], initiatives: ["Trunk-based development", "Automated release pipeline"] },
  { id: "cs-retention", title: "Keep and grow our customers", fn: "success", priority: "retention", krs: [
    { title: "Gross revenue retention", format: "percent", target: 95, start: 90 }, { title: "Net revenue retention", format: "percent", target: 110, start: 100 },
    { title: "Accounts with a success plan", format: "percent", target: 90 }, { title: "Customer satisfaction score", format: "percent", target: 90 }], initiatives: ["Quarterly business reviews", "Health score alerts"] },
  { id: "people-hiring", title: "Hire and keep the people we need", fn: "people", priority: null, krs: [
    { title: "Hiring plan filled", format: "percent", target: 100 }, { title: "Regretted attrition", format: "percent", target: 5, start: 10, direction: "decrease" },
    { title: "New hires productive within 60 days", format: "percent", target: 80 }], initiatives: ["Structured interviews", "30-60-90 onboarding plan"] },
  { id: "finance-margin", title: "Grow with healthy margins", fn: "finance", priority: "revenue", krs: [
    { title: "Gross margin", format: "percent", target: 60, start: 55 }, { title: "Days sales outstanding", format: "count", target: 40, start: 55, direction: "decrease" },
    { title: "Forecast accuracy", format: "percent", target: 95 }], initiatives: ["Monthly margin review per product", "Automated dunning"] },
  { id: "ops-iso", title: "Certify against ISO 27001", fn: "operations", priority: "certification", krs: [
    { title: "Controls implemented", format: "percent", target: 100 }, { title: "Open major findings", format: "count", target: 0, start: 12, direction: "decrease" },
    { title: "Staff trained on security policies", format: "percent", target: 100 }], initiatives: ["Gap assessment", "Internal audit", "Certification audit booked"] },
];

/** Templates matching a function and/or priority type and a search text. */
export function findTemplates(q: { fn?: string; priority?: string; text?: string }, list = TEMPLATES) {
  const text = (q.text ?? "").trim().toLowerCase();
  return list.filter((x) => (!q.fn || x.fn === q.fn) && (!q.priority || x.priority === q.priority)
    && (!text || [x.title, ...x.krs.map((k) => k.title)].some((s) => s.toLowerCase().includes(text))));
}

/** The key results to create from a template, in order. */
export const templateKrs = (tpl: Pick<OkrTemplate, "krs">) => tpl.krs.map((k, i) => ({ title: k.title, format: k.format, startValue: k.start ?? 0, target: k.target, direction: k.direction ?? "increase", sort: i }));
