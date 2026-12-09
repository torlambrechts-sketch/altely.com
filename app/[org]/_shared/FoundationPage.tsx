import { notFound } from "next/navigation";
import { PageHeader, IconButton, FoundationView, DeptFoundationView, DeptCharter, FoundationJourney, StatusPill } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { getCompanyFoundation, getPlan } from "@/lib/db/strategy";
import { getHistory } from "@/lib/db/department";
import { unitScope, deptVM } from "@/lib/db/scope";
import { valuesVM } from "@/lib/db/people";
import { canEditUnit } from "@/lib/domain/permissions";
import type { FoundationSnapshot } from "@/lib/domain/department";
import { getPeople } from "@/lib/db/queries";
import { canEditStrategy } from "@/lib/domain/permissions";
import { journey, type Horizon, type Ambition } from "@/lib/domain/foundation";
import { fill } from "@/lib/domain/format";
import { foundationOverviewVM } from "@/lib/db/foundationOverview";
import type { ItemExtra } from "@/lib/db/strategy";

/** Strategy › Foundation, shared by the main app (strategy/foundation) and the simple app (s/strategy/foundation); `route` is where it lives. */
export async function FoundationPage({ org, unit, route }: { org: string; unit?: string; route: string }) {
  const ctx = await getCtx(org);
  const scope = await unitScope(ctx, unit);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [f, plan, people, history, info] = await Promise.all([getCompanyFoundation(ctx), getPlan(ctx), getPeople(ctx.org.id), getHistory(ctx, null), pageInfo(ctx, route, {})]);
  if (!f) notFound();
  const x = (i: { extra: unknown }) => i.extra as ItemExtra;
  const horizons: Horizon[] = f.items.filter((i) => i.section === "horizon").map((i) => ({ id: i.id, name: i.key, time: x(i).time ?? "", budget: i.value, focus: i.text, now: !!x(i).now }));
  const ambition: Ambition[] = f.items.filter((i) => i.section === "ambition").map((i) => ({ label: i.key, base: x(i).base ?? 0, current: x(i).current ?? 0, target: x(i).target ?? 0, baseLabel: x(i).baseLabel ?? "", currentLabel: x(i).currentLabel ?? "", targetLabel: i.value }));
  const values = f.items.filter((i) => i.section === "value");
  const j = journey(horizons, ambition);
  const approved = f.approvedAt ? f.approvedAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
  if (scope.dept) {
    const d = await deptVM(ctx, scope.dept.id, scope.dept.name, scope.dept.leadId);
    return (
      <>
        <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={t("dept.title", { unit: scope.dept.name, period: j.period })} help={info.page?.help} helpLabel={t("app.help")}
          overview={{ boxKey: "dept-charter", label: t("dept.charter"), summary: t("dept.summary", { status: t(`strategy.${d.status || "none"}`), v: d.version }), children: <DeptCharter d={d} /> }} />
        <DeptFoundationView d={d} canEdit={canEditUnit(ctx.actor, scope.dept.id)} isApprover={ctx.actor.isAdmin || f.approverId === ctx.me.id} />
      </>
    );
  }
  const names = { ...Object.fromEntries(plan.objectives.map((o) => [o.id, o.name])), ...Object.fromEntries(plan.pillars.map((p) => [p.id, p.name])), ...Object.fromEntries(people.map((p) => [p.id, p.name])) };
  const current: FoundationSnapshot = { foundation: { vision: f.vision, purpose: f.purpose, mission: f.mission }, items: f.items };
  const versions = [
    { value: "current", label: t("hist.current"), snapshot: current },
    ...(f.approvedVersion ? [{ value: String(f.approvedVersion.version), label: t("hist.approvedVersion", { v: f.approvedVersion.version }), snapshot: f.approvedVersion.snapshot as FoundationSnapshot }] : []),
  ];

  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={t("fnd.title", { title: f.title, period: j.period || (ctx.org.settings.period ?? "") })}
        help={info.page?.help} helpLabel={t("app.help")}
        meta={<><StatusPill status="on_track" label={t("fnd.versionChip", { v: f.approvedVersion?.version ?? f.version, date: approved })} />{canEditStrategy(ctx.actor) && <IconButton boxed icon="pencil" label={t("fnd.editFoundation")} href={`/${org}/${route}?tab=overview&edit=1`} />}</>}
        overview={{ boxKey: "foundation-journey", label: `${t("fnd.vision")} ${j.summitYear ?? ""}`, summary: t("fnd.summary", { year: j.summitYear ?? "", p: j.wayToAmbition }), double: true,
          children: <FoundationJourney vision={f.vision} purpose={f.purpose} horizons={horizons} ambition={ambition} values={values.map((v) => ({ id: v.id, key: v.key, text: v.text }))} guardrails={f.items.filter((i) => i.section === "guardrail").map((g) => ({ id: g.id, key: g.key, value: g.value }))} way={j.wayToAmbition} initiatives={{ n: plan.initiatives.length, delayed: plan.initiatives.filter((i) => i.status === "delayed").length }} counts={{ pillars: plan.pillars.length, objectives: plan.objectives.length, krs: plan.keyResults.length }} j={{ nowIndex: j.nowIndex, baseYear: j.baseYear ?? null, summitYear: j.summitYear ?? null }} /> }} />


      <FoundationView canEdit={canEditStrategy(ctx.actor)} f={{
        title: f.title, purpose: f.purpose, vision: f.vision, mission: f.mission,
        items: f.items.map((i) => ({ id: i.id, section: i.section, key: i.key, text: i.text, value: i.value, extra: i.extra as Record<string, unknown> })),
        pillars: plan.pillars.map((p) => ({ id: p.id, name: p.name, description: p.description, ownerId: p.ownerId, progress: plan.roll.pillar.get(p.id)!.progress, status: plan.roll.pillar.get(p.id)!.status, objectives: plan.objectives.filter((o) => o.pillarId === p.id).length, keyResults: plan.keyResults.filter((k) => plan.objectives.some((o) => o.pillarId === p.id && o.id === k.objectiveId)).length })),
        people: Object.fromEntries(people.map((p) => [p.id, { name: p.name, initials: p.initials, color: p.color }])),
        history, versions, names, values: await valuesVM(ctx),
        ov: await foundationOverviewVM(ctx, f, plan), ambition: ambition.map((a) => ({ label: a.label, targetLabel: a.targetLabel })), year: j.summitYear ?? null, way: j.wayToAmbition,
      }} />
    </>
  );
}
