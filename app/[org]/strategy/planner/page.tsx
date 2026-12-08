import { PageHeader, OverviewStats, PlannerView } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { plannerVM } from "@/lib/db/planner";
import { fill } from "@/lib/domain/format";

/** Strategy › Planner: one planner for the whole strategy, set up for a purpose (plan, align, execute, review). */
export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [d, info] = await Promise.all([plannerVM(ctx), pageInfo(ctx, "strategy/planner", {})]);
  const risky = d.links.filter((l) => ["at_risk", "off_track"].includes(d.objectives.find((o) => o.id === l.toId)?.status ?? "")).length;
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={t("pl.title")} help={info.page?.help} helpLabel={t("app.help")}
        overview={{ boxKey: "planner-overview", label: t("pl.ov.label"), summary: t("pl.ov.summary", { n: d.objectives.length, l: d.links.length }),
          children: <OverviewStats items={[{ label: t("pl.ov.objectives"), value: d.objectives.length }, { label: t("pl.ov.units"), value: d.units.length }, { label: t("pl.ov.links"), value: d.links.length }, { label: t("pl.ov.risky"), value: risky, tone: risky ? "risk" : undefined }]} /> }} />
      <PlannerView d={d} />
    </>
  );
}
