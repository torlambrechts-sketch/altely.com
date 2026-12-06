import { notFound } from "next/navigation";
import { PageHeader, ContentBox, FoundationView, DeptFoundationView, StatusPill } from "@/components/betelos";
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
import type { ItemExtra } from "@/lib/db/strategy";

export default async function Foundation({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ unit?: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const scope = await unitScope(ctx, (await searchParams).unit);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [f, plan, people, history, info] = await Promise.all([getCompanyFoundation(ctx), getPlan(ctx), getPeople(ctx.org.id), getHistory(ctx, null), pageInfo(ctx, "strategy/foundation", {})]);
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
        <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={t("dept.title", { unit: scope.dept.name, period: j.period })} help={info.page?.help} helpLabel={t("app.help")} />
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
  const card = "flex min-h-[150px] flex-col gap-1.5 rounded-box border p-4";

  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={t("fnd.title", { title: f.title, period: j.period || (ctx.org.settings.period ?? "") })}
        help={info.page?.help} helpLabel={t("app.help")}
        meta={<StatusPill status="on_track" label={t("fnd.versionChip", { v: f.approvedVersion?.version ?? f.version, date: approved })} />} />

      <ContentBox navy boxKey="foundation-journey" title={`${t("fnd.vision")} ${j.summitYear ?? ""}`}>
        <div className="grid grid-cols-[1.6fr_1fr] gap-10">
          <p className="m-0 text-[28px] font-bold leading-tight">{f.vision}</p>
          <p className="m-0 text-[15px] text-on-navy-2"><b className="text-white">{t("fnd.purpose")}</b> · {f.purpose}</p>
        </div>
        <div className="mt-6 grid gap-3" style={{ gridTemplateColumns: `repeat(${horizons.length + 1}, minmax(0,1fr))` }}>
          <div className={`${card} border-white/25`}>
            <span className="text-[12px] font-extrabold uppercase tracking-[.1em] text-on-navy">{t("fnd.past", { year: j.baseYear ?? "" })}</span>
            <b className="text-[17px]">{t("fnd.pastTitle")}</b>
            {ambition.map((a) => <span key={a.label} className="text-[14px] text-on-navy-2">{a.baseLabel} {a.label}</span>)}
          </div>
          {horizons.map((h, i) => {
            const now = i === j.nowIndex, last = i === horizons.length - 1;
            const kicker = last ? t("fnd.summit") : now ? t("fnd.now") : i > j.nowIndex ? t("fnd.next") : "";
            return (
              <div key={h.id} className={`${card} ${now ? "border-white bg-white text-ink" : "border-white/25"}`}>
                <span className={`text-[12px] font-extrabold uppercase tracking-[.1em] ${now ? "text-[var(--st-on-tx)]" : "text-on-navy"}`}>{kicker} · {h.name} · {h.time}</span>
                <b className="text-[17px]">{last ? ambition.map((a) => a.targetLabel).join(" · ") : h.focus}</b>
                <span className={`text-[14px] ${now ? "text-t2" : "text-on-navy-2"}`}>{last ? ambition.map((a) => a.label).join(", ") : t("fnd.budget", { b: h.budget })}</span>
                {now && <span className="mt-auto text-[13px] text-mut">{ambition.map((a) => a.currentLabel).join(" · ")}</span>}
              </div>
            );
          })}
        </div>
        <div className="mt-5 flex items-center gap-3 border-t border-white/20 pt-4">
          <span className="text-[12px] font-extrabold uppercase tracking-[.1em] text-on-navy">{t("fnd.travel")}</span>
          {values.map((v) => <span key={v.id} className="rounded-md border border-white/40 px-2.5 py-1 text-[14px] font-semibold">{v.key}</span>)}
        </div>
      </ContentBox>

      <FoundationView canEdit={canEditStrategy(ctx.actor)} f={{
        title: f.title, purpose: f.purpose, vision: f.vision, mission: f.mission,
        items: f.items.map((i) => ({ id: i.id, section: i.section, key: i.key, text: i.text, value: i.value, extra: i.extra as Record<string, unknown> })),
        pillars: plan.pillars.map((p) => ({ id: p.id, name: p.name, description: p.description, ownerId: p.ownerId, progress: plan.roll.pillar.get(p.id)!.progress, status: plan.roll.pillar.get(p.id)!.status, objectives: plan.objectives.filter((o) => o.pillarId === p.id).length, keyResults: plan.keyResults.filter((k) => plan.objectives.some((o) => o.pillarId === p.id && o.id === k.objectiveId)).length })),
        people: Object.fromEntries(people.map((p) => [p.id, { name: p.name, initials: p.initials, color: p.color }])),
        history, versions, names, values: await valuesVM(ctx),
      }} />
    </>
  );
}
