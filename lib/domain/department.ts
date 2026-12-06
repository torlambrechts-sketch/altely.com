// Department strategy rules: inherit + extend, checks, guardrails, versions (handover §6). Pure functions.
import type { UnitType } from "./enums";

export type GuardrailVerdict = "stricter" | "same" | "new" | "looser";

export const firstNumber = (v: string): number | null => {
  const m = v.replace(",", ".").match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
};

/** "Minimum …" guardrails: higher is stricter; all others: lower is stricter. */
export function compareGuardrail(name: string, company: string | null | undefined, ours: string): GuardrailVerdict {
  if (company == null) return "new";
  const a = firstNumber(company), b = firstNumber(ours);
  if (a === null || b === null || a === b) return a === b ? "same" : "new";
  const min = /^minimum/i.test(name.trim());
  return (min ? b > a : b < a) ? "stricter" : "looser";
}

export type CheckKey = "parts" | "linked" | "guardrails" | "charter";
export type Check = { key: CheckKey; ok: boolean; missing: number };

/** Checks before sending for approval. Send is disabled until all pass. */
export function departmentChecks(d: {
  pillarIds: string[]; partPillarIds: string[];
  objectives: { supportsId: string | null; runTheBusiness: boolean }[];
  guardrails: { name: string; company: string | null; ours: string }[];
  charter: string;
}): Check[] {
  const noPart = d.pillarIds.filter((p) => !d.partPillarIds.includes(p)).length;
  const unlinked = d.objectives.filter((o) => !o.supportsId && !o.runTheBusiness).length;
  const looser = d.guardrails.filter((g) => compareGuardrail(g.name, g.company, g.ours) === "looser").length;
  return [
    { key: "parts", ok: noPart === 0, missing: noPart },
    { key: "linked", ok: unlinked === 0, missing: unlinked },
    { key: "guardrails", ok: looser === 0, missing: looser },
    { key: "charter", ok: d.charter.trim().length > 0, missing: d.charter.trim() ? 0 : 1 },
  ];
}

/** The department whose strategy a unit uses: itself, or the nearest department above it. */
export function strategyUnit<U extends { id: string; parentId: string | null; type: UnitType }>(units: U[], unitId: string | null): U | null {
  let u = units.find((x) => x.id === unitId) ?? null;
  while (u && u.type !== "department") u = units.find((x) => x.id === u!.parentId) ?? null;
  return u;
}

export type Lifecycle = "none" | "draft" | "sent" | "approved";
export type LifecycleAction = "send" | "approve" | "return" | "withdraw" | "propose";
/** Allowed transitions: Draft → Sent → Approved; Return (to Draft), Withdraw (to Draft); Propose a change on Approved starts v+1 Draft. */
export function nextStatus(s: Lifecycle, a: LifecycleAction): Lifecycle | null {
  const t: Record<string, Lifecycle> = { "draft:send": "sent", "sent:approve": "approved", "sent:return": "draft", "sent:withdraw": "draft", "approved:propose": "draft", "none:propose": "draft" };
  return t[`${s}:${a}`] ?? null;
}

// ---- Compare two foundation snapshots, section by section.
export type SnapItem = { section: string; key: string; text: string; value: string; pillarId?: string | null };
export type SnapObjective = { id: string; name: string; supportsId: string | null; runTheBusiness: boolean };
export type FoundationSnapshot = { foundation: { charter?: string; vision?: string; purpose?: string; mission?: string }; items: SnapItem[]; objectives?: SnapObjective[] };
export type CompareRow = { field: string; a: string; b: string; changed: boolean };
export type CompareSection = { section: string; rows: CompareRow[]; changed: boolean };

export function compareSnapshots(a: FoundationSnapshot, b: FoundationSnapshot, objectiveName: (id: string | null) => string = () => ""): CompareSection[] {
  const out: CompareSection[] = [];
  const push = (section: string, rows: CompareRow[]) => out.push({ section, rows, changed: rows.some((r) => r.changed) });
  const fields = (["charter", "vision", "purpose", "mission"] as const).filter((k) => (a.foundation[k] ?? "") || (b.foundation[k] ?? ""));
  push("overview", fields.map((k) => ({ field: k, a: a.foundation[k] ?? "", b: b.foundation[k] ?? "", changed: (a.foundation[k] ?? "") !== (b.foundation[k] ?? "") })));
  for (const section of ["our_part", "wtp", "htw", "horizon", "value", "guardrail"]) {
    const ia = a.items.filter((i) => i.section === section), ib = b.items.filter((i) => i.section === section);
    const keys = [...new Set([...ia.map((i) => i.key), ...ib.map((i) => i.key)])];
    if (!keys.length) continue;
    const val = (i?: SnapItem) => (i ? [i.text, i.value].filter(Boolean).join(" · ") : "");
    push(section, keys.map((k) => { const x = val(ia.find((i) => i.key === k)), y = val(ib.find((i) => i.key === k)); return { field: k, a: x, b: y, changed: x !== y }; }));
  }
  if (a.objectives || b.objectives) {
    const oa = a.objectives ?? [], ob = b.objectives ?? [];
    const ids = [...new Set([...oa.map((o) => o.id), ...ob.map((o) => o.id)])];
    const val = (o?: SnapObjective) => (o ? `${o.name}${o.runTheBusiness ? "" : o.supportsId ? ` → ${objectiveName(o.supportsId)}` : ""}` : "");
    push("objectives", ids.map((id) => { const x = oa.find((o) => o.id === id), y = ob.find((o) => o.id === id); return { field: (y ?? x)!.name, a: val(x), b: val(y), changed: val(x) !== val(y) }; }));
  }
  return out;
}
