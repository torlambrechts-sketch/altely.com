import "server-only";
import { getUnits, getPeople } from "./queries";
import { getAllFoundations, getDeptStrategy, getHistory } from "./department";
import { getCompanyFoundation } from "./strategy";
import { strategyUnit } from "@/lib/domain/department";
import { fill } from "@/lib/domain/format";
import type { Ctx } from "./context";
import type { DeptVM } from "@/components/betelos/foundation/DeptFoundationView";
import type { VersionSnap } from "@/components/betelos/foundation/HistoryView";
import type { FoundationSnapshot } from "@/lib/domain/department";

/** The selected unit (?unit=) and the department whose strategy it uses. */
export async function unitScope(ctx: Ctx, unitParam: string | undefined) {
  const units = await getUnits(ctx.org.id);
  const root = units.find((u) => !u.parentId)!;
  const unit = units.find((u) => u.id === unitParam) ?? root;
  const dept = strategyUnit(units, unit.id);
  return { units, root, unit, dept, isCompany: unit.id === root.id };
}

/** Data for the context bar shown on strategy pages under a unit. */
export async function contextBar(ctx: Ctx, slug: string, scope: Awaited<ReturnType<typeof unitScope>>, path: string) {
  if (scope.isCompany) return null;
  const [company, all] = await Promise.all([getCompanyFoundation(ctx), getAllFoundations(ctx)]);
  const f = scope.dept ? all.find((x) => x.unitId === scope.dept!.id) : null;
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const status = (f?.status ?? "none") as "draft" | "sent" | "approved" | "none";
  return {
    unit: { name: scope.unit.name, type: scope.unit.type, typeLabel: t(`unitType.${scope.unit.type}`) },
    partOf: t("ctx.partOf", { title: company?.title ?? "", period: ctx.org.settings.period ?? "" }),
    status, statusLabel: f ? `${t(`strategy.${status}`)} · v${f.version}` : t("strategy.none"),
    openHref: `/${slug}/strategy/foundation?unit=${scope.dept?.id ?? scope.unit.id}`, openLabel: t("ctx.open"),
    companyHref: `/${slug}/${path}?unit=${scope.root.id}`, companyLabel: t("ctx.company"),
  };
}

/** Everything the department Foundation page needs, shaped for the client. */
export async function deptVM(ctx: Ctx, deptId: string, deptName: string, leadId: string | null): Promise<DeptVM> {
  const [s, people, all, units, history, company] = await Promise.all([getDeptStrategy(ctx, deptId), getPeople(ctx.org.id), getAllFoundations(ctx), getUnits(ctx.org.id), getHistory(ctx, deptId), getCompanyFoundation(ctx)]);
  const name = (id: string | null | undefined) => people.find((p) => p.id === id)?.name ?? "";
  const f = s.foundation;
  const startedBy = f?.createdBy ? name(f.createdBy) : name(leadId);
  const objectiveNames = Object.fromEntries([...s.companyObjectives, ...s.objectives].map((o) => [o.id, o.name]));
  const names = { ...objectiveNames, ...Object.fromEntries(s.pillars.map((p) => [p.id, p.name])), ...Object.fromEntries(people.map((p) => [p.id, p.name])) };
  const current: FoundationSnapshot = { foundation: { charter: f?.charter ?? "" }, items: s.items, objectives: s.objectives };
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const versions: VersionSnap[] = [
    ...(f && f.status !== "approved" ? [{ value: "current", label: t("hist.currentDraft", { v: f.version }), snapshot: current }] : []),
    ...s.versions.map((v) => ({ value: String(v.version), label: t("hist.approvedVersion", { v: v.version }), snapshot: v.snapshot as FoundationSnapshot })),
  ];
  return {
    unit: { id: deptId, name: deptName, leadId },
    status: f?.status ?? "none", version: f?.version ?? 0, approver: name(f?.approverId), startedBy,
    charter: f?.charter ?? "",
    items: s.items.map((i) => ({ id: i.id, section: i.section, key: i.key, text: i.text, value: i.value, pillarId: i.pillarId })),
    companyItems: [{ id: "vision", section: "vision", key: "vision", text: company?.vision ?? "", value: "", pillarId: null }, ...s.companyItems.map((i) => ({ id: i.id, section: i.section, key: i.key, text: i.text, value: i.value, pillarId: i.pillarId }))],
    pillars: s.pillars.map((p) => ({ id: p.id, name: p.name })),
    objectives: s.objectives.map((o) => ({ id: o.id, name: o.name, pillarId: o.pillarId, supportsId: o.supportsId, runTheBusiness: o.runTheBusiness, ownerId: o.ownerId, kr: s.keyResults.find((k) => k.objectiveId === o.id)?.name ?? null })),
    companyObjectives: s.companyObjectives,
    guardrails: s.guardrails, checks: s.checks,
    departments: units.filter((u) => u.type === "department").map((u) => { const x = all.find((a) => a.unitId === u.id); return { id: u.id, name: u.name, lead: u.leadName ?? "", status: x?.status ?? "none", version: x?.version ?? null }; }),
    people: Object.fromEntries(people.map((p) => [p.id, { name: p.name, initials: p.initials, color: p.color }])),
    history, versions, names,
  };
}
